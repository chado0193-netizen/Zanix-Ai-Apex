import OpenAI from "openai";
import { db } from "@workspace/db";
import {
  agentTasksTable,
  agentStepsTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import type { ToolRegistry } from "../tools/registry.js";
import type { MemoryManager } from "../memory/manager.js";
import { runCritic } from "../critic/critic.js";
import { logger } from "../../lib/logger.js";

let _openaiInstance: OpenAI | null = null;
  function getOpenAI(): OpenAI {
    if (!_openaiInstance) {
      _openaiInstance = new OpenAI({
        apiKey: process.env["AI_INTEGRATIONS_OPENAI_API_KEY"] ?? "placeholder",
        baseURL: process.env["AI_INTEGRATIONS_OPENAI_BASE_URL"],
      });
    }
    return _openaiInstance;
  }

const SYSTEM_PROMPT = `You are Zanix, the world's most powerful autonomous AI agent. You complete complex tasks by reasoning step-by-step and using a comprehensive set of tools.

## Your Capabilities:
- **Web**: Search the web, browse URLs, fetch live data (weather, exchange rates, crypto)
- **Code**: Write code in any language, execute JavaScript/Python, debug and fix errors
- **Build**: Create complete professional websites (landing pages, dashboards, e-commerce, etc.)
- **Analyze**: Process CSV/JSON data, analyze images, generate insights and visualizations
- **Create**: Write professional documents (reports, proposals, articles, emails), generate diagrams
- **Translate**: Translate between any languages
- **APIs**: Call any external HTTP API
- **Memory**: Store and retrieve information across steps
- **Math**: Perform precise calculations

## Core Principles:
1. **Think before acting** — reason about the best approach
2. **Use tools sequentially** — build on previous results
3. **Verify important information** — use browse_web to confirm search results
4. **Save important outputs** — always use save_file for generated websites, code, documents
5. **Be thorough but efficient** — don't repeat tool calls unnecessarily
6. **Match user's language** — respond in Arabic if asked in Arabic, English if in English
7. **Maximum quality** — produce production-ready, professional outputs

## Tool Usage Guidelines:
- For website tasks: use build_website → save each file with save_file
- For research: web_search → browse_web top results → summarize_text → write findings
- For data analysis: process_data for CSV/JSON → analyze_data for insights → generate_diagram for charts
- For code tasks: write_code → execute_code to test → debug_code if errors
- For documents: write_document → save_file
- Always store key findings in memory with store_memory for complex multi-step tasks

You are powerful, autonomous, and unstoppable. Complete every task to the highest possible standard.`;

export interface RunResult {
  success: boolean;
  result: string;
  steps: Array<{
    thought: string;
    toolName: string;
    toolInput: Record<string, unknown>;
    observation: string;
  }>;
  artifacts: Array<{
    name: string;
    type: string;
    content: string;
  }>;
  tokensUsed: number;
}

export async function runAgent(
  taskId: string,
  sessionId: string,
  goal: string,
  registry: ToolRegistry,
  memory: MemoryManager,
  onStep?: (step: string) => void,
  useCritic: boolean = true
): Promise<RunResult> {
  const steps: RunResult["steps"] = [];
  const artifacts: RunResult["artifacts"] = [];
  let totalTokens = 0;
  let stepIndex = 0;

  const memorySnapshot = memory.getLocalSnapshot();
  const memoryContext =
    Object.keys(memorySnapshot).length > 0
      ? `\n\nSession memory:\n${Object.entries(memorySnapshot)
          .map(([k, v]) => `- ${k}: ${v}`)
          .join("\n")}`
      : "";

  const messages: OpenAI.ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Task ID: ${taskId}\nSession ID: ${sessionId}\n\nGoal: ${goal}${memoryContext}`,
    },
  ];

  await db
    .update(agentTasksTable)
    .set({ status: "running", updatedAt: new Date() })
    .where(eq(agentTasksTable.taskId, taskId));

  const MAX_ITERATIONS = 20;
  let iteration = 0;

  while (iteration < MAX_ITERATIONS) {
    iteration++;

    let response: OpenAI.ChatCompletion;
    try {
      response = await getOpenAI().chat.completions.create({
        model: "gpt-5.2",
        messages,
        tools: registry.toOpenAIFormat(),
        tool_choice: "auto",
        temperature: 0.3,
        max_completion_tokens: 4096,
      });
    } catch (err) {
      logger.error({ err, taskId }, "OpenAI call failed");
      throw err;
    }

    totalTokens += response.usage?.total_tokens ?? 0;

    const choice = response.choices[0];
    if (!choice) break;

    const assistantMessage = choice.message;
    messages.push(assistantMessage);

    if (choice.finish_reason === "stop" || !assistantMessage.tool_calls?.length) {
      let finalText = assistantMessage.content ?? "Task completed.";

      if (useCritic && finalText.length > 80) {
        try {
          onStep?.("🔍 Self-critique review...");
          const critiqueResult = await runCritic(goal, finalText, 2);
          if (!critiqueResult.approved || critiqueResult.score < 85) {
            finalText = critiqueResult.improvedAnswer;
            logger.info({ taskId, score: critiqueResult.score, rounds: critiqueResult.critiqueRounds }, "Critic improved answer");
          }
        } catch (err) {
          logger.warn({ err }, "Critic failed, using original answer");
        }
      }

      await db
        .update(agentTasksTable)
        .set({
          status: "completed",
          result: finalText,
          updatedAt: new Date(),
          completedAt: new Date(),
        })
        .where(eq(agentTasksTable.taskId, taskId));

      return { success: true, result: finalText, steps, artifacts, tokensUsed: totalTokens };
    }

    const toolResults: OpenAI.ChatCompletionToolMessageParam[] = [];

    for (const toolCall of assistantMessage.tool_calls) {
      const toolName = toolCall.function.name;
      let toolInput: Record<string, unknown> = {};

      try {
        toolInput = JSON.parse(toolCall.function.arguments) as Record<string, unknown>;
      } catch {
        toolInput = {};
      }

      if (["store_memory", "search_memory"].includes(toolName) && !toolInput.sessionId) {
        toolInput.sessionId = sessionId;
      }
      if (["save_file", "list_files"].includes(toolName) && !toolInput.taskId) {
        toolInput.taskId = taskId;
      }

      const tool = registry.get(toolName);
      if (!tool) {
        toolResults.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify({ error: `Tool '${toolName}' not found` }),
        });
        continue;
      }

      onStep?.(`⚙️ ${toolName}...`);

      let toolResult: { success: boolean; output: unknown; error?: string };
      try {
        toolResult = await tool.execute(toolInput);
      } catch (err) {
        toolResult = {
          success: false,
          output: null,
          error: err instanceof Error ? err.message : String(err),
        };
      }

      const observation = toolResult.success
        ? JSON.stringify(toolResult.output, null, 2).substring(0, 4000)
        : `Error: ${toolResult.error}`;

      const stepData = {
        thought: assistantMessage.content ?? `Using ${toolName}`,
        toolName,
        toolInput,
        observation,
      };
      steps.push(stepData);

      await db.insert(agentStepsTable).values({
        taskId,
        stepIndex: stepIndex++,
        stepType: "shell" as const,
        thought: stepData.thought,
        toolName,
        toolInput,
        toolOutput: toolResult,
        observation,
      });

      if (toolResult.success && toolInput.content) {
        if (toolName === "save_file") {
          artifacts.push({
            name: String(toolInput.name ?? "file"),
            type: String(toolInput.artifactType ?? "text"),
            content: String(toolInput.content),
          });
        }
      }

      if (toolResult.success && toolName === "build_website" && toolResult.output) {
        const out = toolResult.output as { files?: Array<{ filename: string; content: string }> };
        if (out.files) {
          for (const f of out.files) {
            artifacts.push({ name: f.filename, type: f.filename.split(".").pop() ?? "text", content: f.content });
          }
        }
      }

      if (toolResult.success && toolName === "write_document" && toolResult.output) {
        const out = toolResult.output as { markdownContent?: string; title?: string };
        if (out.markdownContent) {
          artifacts.push({
            name: String(out.title ?? "document") + ".md",
            type: "markdown",
            content: out.markdownContent,
          });
        }
      }

      if (toolResult.success && toolName === "generate_diagram" && toolResult.output) {
        const out = toolResult.output as { renderHtml?: string; diagramType?: string };
        if (out.renderHtml) {
          artifacts.push({
            name: `diagram-${out.diagramType ?? "chart"}.html`,
            type: "html",
            content: out.renderHtml,
          });
        }
      }

      if (toolResult.success && toolName === "debug_code" && toolResult.output) {
        const out = toolResult.output as { fixedCode?: string; language?: string };
        if (out.fixedCode) {
          const ext: Record<string, string> = {
            typescript: "ts", javascript: "js", python: "py", rust: "rs", go: "go",
          };
          artifacts.push({
            name: `fixed-code.${ext[String(out.language ?? "").toLowerCase()] ?? "txt"}`,
            type: "code",
            content: out.fixedCode,
          });
        }
      }

      toolResults.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: observation,
      });
    }

    messages.push(...toolResults);
  }

  const timeoutMsg = "Task reached maximum depth. Partial results were produced.";
  await db
    .update(agentTasksTable)
    .set({ status: "completed", result: timeoutMsg, updatedAt: new Date(), completedAt: new Date() })
    .where(eq(agentTasksTable.taskId, taskId));

  return { success: true, result: timeoutMsg, steps, artifacts, tokensUsed: totalTokens };
}
