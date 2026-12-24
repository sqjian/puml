# Order Refunds

## Request Validation

同一笔订单可以分次退款。每次申请时，订单服务都要扣除已退款和退款中的金额，计算可退余额。

~~~puml
@startuml refund_validation
title 退款申请校验
start
:计算可退余额;
if (申请金额 > 0?) then (是)
  if (申请金额超过可退余额?) then (是)
    :拒绝申请，提示余额不足;
  else (否)
    :创建退款单并预留金额;
    :返回 202 Accepted;
  endif
else (否)
  :拒绝申请，提示金额无效;
endif
stop
@enduml
~~~

## Response

以下响应表示系统已受理一笔 **¥25.00** 的退款申请。金额以分为单位。

```json
{
  "refund_id": "rf_42",
  "amount_in_cents": 2500,
  "status": "PENDING"
}
```

## Status Updates

客户端使用 `refund_id` 查询进度。收到支付渠道的最终结果后，订单服务更新退款状态。

```{plantuml}
@startuml refund_status
title 退款状态流转
hide empty description
state "已受理" as PENDING
state "退款中" as PROCESSING
state "已退款" as SUCCEEDED #D4F5E5
state "退款失败" as FAILED #FFE0DA

[*] --> PENDING
PENDING --> PROCESSING : 提交支付渠道
PROCESSING --> SUCCEEDED : 确认到账
PROCESSING --> FAILED : 渠道拒绝
SUCCEEDED --> [*] : 计入已退款金额
FAILED --> [*] : 释放预留金额
@enduml
```
