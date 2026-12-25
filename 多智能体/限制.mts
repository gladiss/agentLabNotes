// 限制

// 压缩：
// 启用多智能体功能时，不支持 /responses/compact 端点。
// 当 multi_agent.enabled 设为 true 时，即使请求中未配置 context_management，服务端也会启用自动压缩。根智能体和每个子智能体的上下文会分别压缩，以保持彼此独立。您仍可覆盖 compact_threshold，只需在请求中显式设置 context_management.compact_threshold。
// 启用多智能体功能时，不支持 reasoning.summary。
// 启用多智能体功能时，不支持 max_tool_calls。
// max_concurrent_subagents 的默认值为 3，建议使用此设置。