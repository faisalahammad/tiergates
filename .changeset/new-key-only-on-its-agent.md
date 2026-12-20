---
'tiergates': patch
---

A new provider connection is now enabled only on the harness it was connected for, plus the Playground, instead of on every harness. Adding app B's provider key no longer gives app A's routes access to it. Pass `enableForAllAgents: true` to `POST /api/v1/routing/:agentName/providers` (or `all_agents: true` to the `manifest_provider_connect` MCP tool) to enable it on every harness. Connections made from the workspace Providers page, from the Playground, with `mnfst provider connect` without `--agent`, and custom provider definitions still go to every harness. Existing access is unchanged.
