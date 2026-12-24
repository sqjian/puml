# Webhook Delivery

通知服务两次投递同一个事件 `evt_42`。第一页展示响应丢失，第二页展示接收方如何避免重复发货。

```puml
@startuml webhook_delivery
title 首次投递：响应丢失
hide footbox
participant "通知服务" as Sender
participant "履约服务" as Receiver
database "履约库" as DB

Sender -> Receiver : POST /events\nOrderPaid(evt_42)
Receiver -> DB : 在同一事务中记录 evt_42 并创建发货单
DB --> Receiver : 提交成功
Receiver ->x Sender : 204 No Content
... 等待响应超时 ...
Sender -> Sender : 安排重试

newpage 再次投递：识别重复事件
Sender -> Receiver : POST /events\nOrderPaid(evt_42)
Receiver -> DB : 尝试记录 evt_42
DB --> Receiver : 事件已存在
Receiver --> Sender : 204 No Content
Sender -> Sender : 停止重试
@enduml
```

| 投递次数 | 发送方看到的结果 | 发货单总数 |
| --- | --- | --- |
| 第一次 | 超时 | 1 |
| 第二次 | `204 No Content` | 1 |
