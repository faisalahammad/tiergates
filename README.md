<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="packages/frontend/public/logotype-dark.svg">
    <img src="packages/frontend/public/logotype-white.svg" alt="TierGates" height="53" title="TierGates"/>
  </picture>
</p>

<h3 align="center">One OpenAI-compatible endpoint.<br>Every request goes to the cheapest model that can handle it.</h3>

<p align="center">
  <a href="https://github.com/faisalahammad/tiergates/actions/workflows/ci.yml"><img src="https://github.com/faisalahammad/tiergates/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
  <a href="docs/self-hosting.md"><img src="https://img.shields.io/badge/self--hosted-Docker-2496ED?logo=docker&logoColor=white" alt="Self-hosted with Docker"></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen" alt="Pull requests welcome"></a>
</p>

<p align="center">
  <a href="#quick-start"><b>Quick start</b></a> ·
  <a href="#whats-new"><b>What's new</b></a> ·
  <a href="#providers"><b>Providers</b></a> ·
  <a href="docs/self-hosting.md"><b>Self-hosting guide</b></a> ·
  <a href="https://tiergates.com/"><b>Setup site</b></a>
</p>

---

## What is TierGates?

TierGates is an open-source, self-hosted LLM gateway for AI agents and apps. You connect your API keys, subscriptions and local models once. Your agent sends `"model": "auto"` to one endpoint, and TierGates picks the model.

```mermaid
flowchart LR
    A["Your agent or app<br/>model: auto"] --> B{"TierGates<br/>picks a route"}
    B --> C["Custom (header) tier"]
    B --> D["Task-specific tier"]
    B --> E["Complexity or default tier"]
    C & D & E --> F["Model, provider key 1"]
    F -. "key fails" .-> G["Same model, next key"]
    G -. "keys fail" .-> H["Next fallback model"]
```

## What's new

| Feature                           | What you get                                                                                                                                                                                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🧩 **Infron provider**            | Connect Infron with an API key: live model list, prices and routing.                                                                                                                                                                                 |
| 📦 **More plan models**           | Subscription connections also offer the plan models listed on modelparams.dev.                                                                                                                                                                       |
| 🔐 **Keys stay on their harness** | A new provider connection is enabled only on the harness you connected it for, plus the Playground.                                                                                                                                                  |
| 🧠 **Ollama Cloud reasoning**     | `reasoning_effort` now reaches Ollama Cloud, so thinking models can reason less.                                                                                                                                                                     |
| 🔁 **Key failover**               | When a key fails with an auth, billing, quota, rate limit or provider error, or its stream dies before the first byte, Auto routes try the next key of the same provider before the next fallback model. Pinned routes still use only their own key. |
| 🩺 **Key status and reset**       | See the last served key and the last failure of each key. **Reset rotation** starts again from the first key, from the dashboard, the `mnfst` CLI or MCP.                                                                                            |
| 🛡️ **Instance settings**          | The super admin (the first user who signed up) can turn sign-up on or off, keep request logs for 1, 7, 15, 30, 60 or 90 days or forever, and pick a 12 or 24 hour clock.                                                                             |
| 🚦 **Gateway limits**             | The defaults now fit several coding agents on one install: 100 requests in flight, 1000 per minute per tenant and 2000 per IP. The super admin can change them in Instance settings, without a restart.                                              |
| 🔒 **Private by default**         | Telemetry and Autofix are opt-in. The discovery and contact forms are removed.                                                                                                                                                                       |

## Features

- 🧭 **Complexity routing:** every request is scored and sent to a Simple, Standard, Complex or Reasoning tier
- 🎯 **Task-specific routing:** coding, web browsing, data analysis and other task types can have their own models
- 🔀 **Default and custom (header) routing**, with up to 5 fallbacks per tier
- 💾 **Request and response logs** for success and error messages
- 📊 **Cost tracking, notifications and limits** per agent
- 🧰 **Three ways to manage it:** dashboard, `mnfst` [CLI](packages/cli/README.md) and [remote MCP server](docs/self-hosting.md#13-mcp-server)

TierGates is a fork of [Manifest LLM Gateway](https://github.com/mnfst/llm-gateway), maintained on its own. It keeps complexity and task-specific routing turned on for every agent, while upstream is retiring them.

## Quick start

No coding needed. You only need Docker, and the installer does the rest.

1. **Install Docker.** Get [Docker Desktop](https://www.docker.com/products/docker-desktop/) for Mac or Windows and start it. On a Linux server, follow [Install Docker](docs/self-hosting.md#2-install-docker). On Windows, run step 2 inside WSL (Ubuntu).
2. **Paste this command into a terminal and press Enter.** When it asks `Proceed? [y/N]`, type `y`.

   ```bash
   bash <(curl -sSL https://raw.githubusercontent.com/faisalahammad/tiergates/main/docker/install.sh)
   ```

3. **Wait a couple of minutes.** The first run downloads TierGates and its database. This is normal.
4. **Open [http://localhost:2099](http://localhost:2099)** and create your account. The first account becomes the admin.

Files are kept in `~/manifest`. For upgrades and backups, see the [self-hosting guide](docs/self-hosting.md).

TierGates ships as a multi-arch (amd64 and arm64) Docker image: `ghcr.io/faisalahammad/tiergates`.

### Deploy to a cloud host

No server of your own? These buttons set up TierGates on a hosting company. Each one needs an account there, and it may cost money.

<p>
  <a href="https://render.com/deploy?repo=https://github.com/faisalahammad/tiergates"><img src="https://img.shields.io/badge/Deploy%20on-Render-000000?style=for-the-badge&logo=render&logoColor=white" alt="Deploy on Render"></a>
  <a href="https://cloud.digitalocean.com/apps/new?repo=https://github.com/faisalahammad/tiergates/tree/main"><img src="https://img.shields.io/badge/Deploy%20on-DigitalOcean-0080FF?style=for-the-badge&logo=digitalocean&logoColor=white" alt="Deploy on DigitalOcean"></a>
  <a href="https://www.heroku.com/deploy?template=https://github.com/faisalahammad/tiergates"><img src="https://img.shields.io/badge/Deploy%20on-Heroku-430098?style=for-the-badge" alt="Deploy on Heroku"></a>
</p>

| Host         | Before you click                                                                                                                                |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Render       | The web service and disk are paid. The free database [expires after 30 days](https://render.com/docs/free#30-day-limit), so upgrade it in time. |
| DigitalOcean | Create a private Space and an access key first. Follow the [DigitalOcean guide](deploy/digitalocean/TUTORIAL.md).                               |
| Heroku       | Create an S3-compatible bucket first. Follow the [Heroku guide](deploy/heroku/TUTORIAL.md).                                                     |

Create your account as soon as the app is live. The first account becomes the admin.

| Guide                                                                        | Use it for                                        |
| ---------------------------------------------------------------------------- | ------------------------------------------------- |
| [Self-hosting guide](docs/self-hosting.md)                                   | VPS or your own machine, HTTPS, backups, upgrades |
| [Setup site](https://tiergates.com/)                                         | Docker, VPS, Dokploy and Coolify on one page      |
| [Build the image yourself](docs/self-hosting.md#10-build-the-image-yourself) | Run your own build from source                    |
| [Docker reference](docker/DOCKER_README.md)                                  | Image settings and environment variables          |
| [Move from Manifest](docs/self-hosting.md#8-move-from-manifest-to-tiergates) | Keep your users, keys and history                 |

## Providers

TierGates connects to **300+ models through 36 built-in provider connections** plus any custom OpenAI/Anthropic-compatible endpoint. Bring your own API key, reuse one of **18 subscription flows**, or run models locally. Everything is routed through the same OpenAI-compatible endpoint.

Provider catalogs are discovered dynamically when credentials are connected. The model names below are examples, not full catalogs.

<details>
<summary><b>Show all providers</b></summary>
<br>

| Provider                                                                                 | API key / local | Subscription                   | Model catalog                                                               |
| ---------------------------------------------------------------------------------------- | :-------------: | :----------------------------- | --------------------------------------------------------------------------- |
| [**Alibaba Cloud / Qwen**](https://www.alibabacloud.com/en/solutions/generative-ai/qwen) |       ✅        | ✅ Qwen Token Plan             | Qwen 4 Max, Qwen 3.8 Max / Flash, DeepSeek, Kimi, GLM                       |
| [**Anthropic**](https://www.anthropic.com/)                                              |       ✅        | ✅ Claude Max / Pro            | Claude Opus 5.5, Sonnet 5.5, Haiku 5.5, Fable 5.2                           |
| [**AWS Bedrock**](https://aws.amazon.com/bedrock/)                                       |       ✅        | —                              | Claude, GPT, Kimi, MiniMax, Nemotron, Nova via Bedrock                      |
| [**BytePlus**](https://www.byteplus.com/en/activity/codingplan)                          |        —        | ✅ ModelArk Coding Plan        | Ark Code, Seed Code, GLM, Kimi, DeepSeek, GPT-OSS                           |
| [**Cerebras**](https://www.cerebras.ai/)                                                 |       ✅        | —                              | Qwen 3.8, GPT-OSS on Cerebras inference                                     |
| [**ClinePass**](https://app.cline.bot/)                                                  |        —        | ✅ ClinePass subscription      | `cline-pass/glm-5.2`, Kimi K3, DeepSeek V4, MiMo V2.5, MiniMax M3, Qwen 3.7 |
| [**Command Code**](https://commandcode.ai/studio)                                        |        —        | ✅ Command Code subscription   | Claude, GPT, DeepSeek V4.1, Qwen 4, Gemini 4, Kimi K3.1                     |
| **Custom**                                                                               |       ✅        | —                              | Any `/v1/chat/completions` or `/v1/messages` endpoint                       |
| [**DeepSeek**](https://www.deepseek.com/)                                                |       ✅        | —                              | DeepSeek V4.1 Flash, V4 Pro                                                 |
| [**Fireworks AI**](https://fireworks.ai/)                                                |       ✅        | —                              | DeepSeek V4.1, Kimi K3.1, Qwen 4, MiniMax M3.1                              |
| [**GitHub Copilot**](https://github.com/features/copilot)                                |        —        | ✅ Copilot subscription        | Claude, GPT, Gemini, Grok via Copilot                                       |
| [**Google**](https://ai.google.dev/)                                                     |       ✅        | ⚠️ Existing sign-ins only      | Gemini 4, Gemini 3.8 Flash, 3.5 Flash-Lite                                  |
| [**Google Vertex AI**](https://cloud.google.com/vertex-ai)                               |       ✅        | —                              | Gemini models via Vertex AI                                                 |
| [**Groq**](https://groq.com/)                                                            |       ✅        | —                              | Qwen 3.8, GPT-OSS                                                           |
| [**Hugging Face**](https://huggingface.co/docs/inference-providers/)                     |       ✅        | —                              | Open models through Hugging Face Inference Providers                        |
| [**Infron**](https://infron.ai/)                                                         |       ✅        | —                              | Models from many vendors, billed by usage                                   |
| [**Kilo**](https://kilo.ai/)                                                             |       ✅        | —                              | Kilo Gateway catalog                                                        |
| [**Kiro**](https://kiro.dev/)                                                            |        —        | ✅ Kiro subscription           | `kiro/auto`, Claude, DeepSeek, MiniMax, GLM, Qwen                           |
| [**llama.cpp**](https://github.com/ggml-org/llama.cpp)                                   |    🖥️ Local     | —                              | Local GGUF models, port `8080`                                              |
| [**LM Studio**](https://lmstudio.ai/)                                                    |    🖥️ Local     | —                              | Local GGUF models, port `1234`                                              |
| [**Meta**](https://www.meta.ai/)                                                         |       ✅        | —                              | Muse Spark 1.3 / 1.2 / 1.1 + Contributor routes (Meta Model API)            |
| [**MiniMax**](https://www.minimax.io/)                                                   |       ✅        | ✅ MiniMax Coding Plan         | MiniMax M3.1 Flash, M3                                                      |
| [**Mistral**](https://mistral.ai/)                                                       |       ✅        | ✅ Mistral Vibe                | Mistral Large 4, Mistral Small, Ministral, Codestral                        |
| [**Moonshot** (Kimi)](https://kimi.ai/)                                                  |       ✅        | ✅ Kimi Coding Plan            | Kimi K3.1 Pro, K3, Kimi for Coding                                          |
| [**NousResearch**](https://portal.nousresearch.com/)                                     |        —        | ✅ NousResearch subscription   | NousResearch Portal model catalog                                           |
| [**NVIDIA NIM**](https://build.nvidia.com/)                                              |       ✅        | —                              | Nemotron 3.5, Nemotron 3 Ultra, GLM 5.3 Flash, MiniMax M3.1 Flash           |
| [**Ollama / Ollama Cloud**](https://ollama.com/)                                         |    🖥️ Local     | ✅ Ollama Cloud                | Local tags: Llama, Qwen, Gemma. Cloud: DeepSeek V4.1, GLM 5.3, Kimi K3.1    |
| [**OpenAI**](https://platform.openai.com/)                                               |       ✅        | ✅ ChatGPT Plus / Pro / Team   | GPT-6.2 (Astra / Sol), GPT-6.1 (Sol / Terra), GPT-6 Luna, GPT-5.6           |
| [**OpenCode Go**](https://opencode.ai/)                                                  |        —        | ✅ OpenCode Go                 | DeepSeek V4.1, Qwen 4, Kimi K3.1, MiniMax M3.1, MiMo V2.6, GLM 5.3          |
| [**OpenCode Zen**](https://opencode.ai/)                                                 |       ✅        | —                              | Curated Claude, GPT, DeepSeek, MiMo, Nemotron                               |
| [**OpenRouter**](https://openrouter.ai/)                                                 |       ✅        | —                              | 300+ models across labs                                                     |
| [**Pioneer**](https://pioneer.ai/)                                                       |       ✅        | —                              | OpenAI-compatible and fine-tuned Pioneer models                             |
| [**Token Harbor**](https://tokenharbor.ai/)                                              |        —        | ✅ Token Harbor Pass (API key) | Claude, GPT, Gemini, Grok, DeepSeek, Qwen                                   |
| [**xAI**](https://x.ai/)                                                                 |       ✅        | ✅ Grok subscription           | Grok 4.7, Grok 4.6, Grok 4.5, Grok 4.3                                      |
| [**Xiaomi MiMo**](https://platform.xiaomimimo.com/)                                      |       ✅        | ✅ MiMo Token Plan             | MiMo V2.6 Pro, V2.6 Flash                                                   |
| [**Z.ai**](https://z.ai/)                                                                |       ✅        | ✅ GLM Coding Plan             | GLM 5.3, GLM 5.3 Flash, GLM 5.2                                             |

</details>

## Contributing

Pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. CI checks must pass, and a maintainer reviews each pull request before it is merged.

Found a security problem? Please report it privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). TierGates is based on Manifest LLM Gateway, which is also MIT licensed. The original copyright notice is kept in [LICENSE](LICENSE).
