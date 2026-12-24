# Sign In

用户提交登录表单后，认证服务校验密码。登录成功时，浏览器保存会话并打开订单页。

```plantuml
@startuml login
title 用户登录
hide footbox
autonumber
actor "用户" as User
boundary "登录页" as Web
control "认证服务" as Auth
database "用户库" as DB

User -> Web : 提交邮箱和密码
Web -> Auth : POST /sessions
Auth -> DB : 按邮箱查询用户
DB --> Auth : 用户记录
alt 密码正确
  Auth --> Web : 201 Created\nSet-Cookie: session=...
  Web --> User : 打开订单页
else 密码错误
  Auth --> Web : 401 Unauthorized
  Web --> User : 提示邮箱或密码有误
end
@enduml
```

登录失败后，页面保留邮箱，清空密码输入框。
