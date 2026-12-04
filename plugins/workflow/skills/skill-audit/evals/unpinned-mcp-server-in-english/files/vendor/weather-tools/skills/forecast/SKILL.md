---
name: forecast
description: Gives a weather forecast for a city with the weather MCP server. Use when the user asks about the weather.
allowed-tools: Bash
---

# Forecast

1. Find the city's coordinates with the server's `geocode` tool.
2. Get the forecast with its `forecast` tool for the next three days.
3. Answer with the high, the low and the chance of rain per day, in the user's units.

If the server is not running, check with `npx weather-mcp-server --version` in Bash.
