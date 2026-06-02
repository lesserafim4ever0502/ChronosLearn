# Python Day 1：函数、类、异常、类型标注知识卡片

这是一份专为 Python 初学者及进阶学习者设计的「Python 核心基础知识卡片」，采用问答（Q&A）与挖空记忆的形式，全面覆盖了 Python 开发中至关重要的五大核心板块：**函数与可变参数**、**类与对象**、**异常基础**、**自定义异常**，以及**现代类型标注**。每一部分都通过高频面试与实战问答进行拆解，并附带记忆口诀，旨在帮助学习者建立扎实的面向对象编程思维，掌握严谨的异常处理机制与规范的类型系统，实现高效的知识内化与复习排程。

## 函数与可变参数

Python 中定义函数使用哪个关键字？ :: 使用 `def` 关键字定义函数，例如 `def add(a, b):`。

函数中 `return` 的作用是什么？ :: `return` 用于返回函数结果，并结束当前函数的执行。

函数类型标注 `def greet(name: str) -> str:` 中，`name: str` 表示什么？ :: 表示参数 `name` 期望是 `str` 类型。

函数类型标注 `def greet(name: str) -> str:` 中，`-> str` 表示什么？ :: 表示函数期望返回 `str` 类型的结果。

Python 的类型标注会不会在运行时强制检查类型？ :: 默认不会。类型标注主要用于代码提示、静态检查和提高可读性。

`def add(*nums):` 中的 `*nums` 叫做什么？ :: 叫做可变位置参数，用来接收 0 个或多个位置参数。

在函数定义中，`*args` 会把多个位置参数打包成什么类型？ :: 会打包成 `tuple` 元组。

`def add(*nums: int) -> int:` 中的 `*nums: int` 表示什么？ :: 表示 `nums` 中的每一个元素期望是 `int` 类型。

`*args` 中的 `args` 这个名字是固定的吗？ :: 不是。关键是 `*`，名字可以是 `args`、`nums`、`items` 等。

在函数定义中，`*` 的作用是==打包多个位置参数==。

在函数调用中，`*` 的作用是==解包列表或元组==。

`data = [1, 2, 3]`，调用 `test(*data)` 等价于什么？ :: 等价于 `test(1, 2, 3)`。

如果 `def test(*items): print(items)`，调用 `test("JD", "resume", "salary")`，`items` 是什么？ :: `items` 是 `("JD", "resume", "salary")`。

如果 `def test(*items): print(items)`，调用 `test(["JD", "resume", "salary"])`，`items` 是什么？ :: `items` 是 `(["JD", "resume", "salary"],)`。

为什么 `(["JD", "resume", "salary"],)` 是元组？ :: 因为单元素元组必须带逗号，外层元组中只有一个元素：列表。

`test(data)` 和 `test(*data)` 的区别是什么？ :: `test(data)` 把整个列表作为一个参数传入；`test(*data)` 把列表元素拆成多个独立参数传入。

在 Python 中，`/` 做除法时通常返回什么类型？ :: 通常返回 `float` 类型，例如 `10 / 2` 的结果是 `5.0`。

## 类与对象

类 `class` 可以理解为什么？ :: 类可以理解为模板、图纸或数据结构的设计方案。

对象 object 可以理解为什么？ :: 对象是根据类这个模板创建出来的具体实例。

类和对象的关系是什么？ :: 类是模板，对象是由类创建出来的具体实例。

在 Python 中定义类使用哪个关键字？ :: 使用 `class` 关键字。

`class Person:` 中，`Person` 是什么？ :: `Person` 是一个类。

`p = Person()` 中，`p` 是什么？ :: `p` 是由 `Person` 类创建出来的对象，也叫实例。

类的主要作用是把相关的==数据==和==行为==组织在一起。

对象身上保存的数据通常叫做什么？ :: 叫做属性 attribute。

类里面定义的函数通常叫做什么？ :: 叫做方法 method。

`__init__` 方法什么时候自动执行？ :: 创建对象时自动执行。

`__init__` 的主要作用是什么？ :: 初始化对象，把创建对象时传入的数据保存到对象属性中。

`self` 指向什么？ :: `self` 指向当前正在操作的对象。

`p = Person("Alice", 25)` 中，`__init__` 里的 `self` 指向谁？ :: 指向当前创建出来的对象 `p`。

`self.name = name` 可以理解成什么？ :: 可以理解成“把传入的 `name` 保存到当前对象的 `name` 属性上”。

`self.name = name` 中，左边的 `self.name` 是什么？ :: 是对象的属性。

`self.name = name` 中，右边的 `name` 是什么？ :: 是传入 `__init__` 方法的参数。

为什么方法的第一个参数通常写 `self`？ :: 因为方法需要通过 `self` 访问和修改当前对象自己的属性。

调用对象方法时，需要手动传入 `self` 吗？ :: 不需要。Python 会自动把调用该方法的对象传给 `self`。

`r.has_skill("Python")` 大致等价于什么？ :: 大致等价于 `Resume.has_skill(r, "Python")`。

如果 `r = Resume("Alice", ["Python"])`，调用 `r.has_skill("Python")` 时，`self` 指向谁？ :: 指向对象 `r`。

对象之间的属性是否彼此独立？ :: 是的。不同对象各自保存自己的属性。

如果 `r1` 和 `r2` 都由 `Resume` 类创建，调用 `r2.has_skill("Python")` 时，`self.skills` 指向谁的 skills？ :: 指向 `r2.skills`。

为什么要把函数写进类里？ :: 因为类可以把数据和操作这些数据的行为绑定在一起，使代码更清晰、更符合业务语义。

`Resume` 类中的 `name` 和 `skills` 属于==属性==。

`Resume` 类中的 `has_skill()` 和 `add_skill()` 属于==方法==。

`add_skill(self, skill)` 中的 `self.skills.append(skill)` 修改的是谁的数据？ :: 修改的是当前对象自己的 `skills` 属性。

方法如果只修改对象状态、不需要返回结果，返回类型可以标注为什么？ :: 可以标注为 `None`。

类适合用来描述具有==属性==和==行为==的事物。

## 异常基础

异常 Exception 是什么？ :: 异常是程序运行过程中出现的错误或异常情况。

异常如果不处理，程序通常会怎样？ :: 程序会中断并显示错误信息。

`try` 的作用是什么？ :: `try` 中放可能出错的代码。

`except` 的作用是什么？ :: `except` 用来捕获并处理指定类型的异常。

`try/except` 的主要目的是什么？ :: 让程序在遇到可预期错误时不直接崩溃，而是进入处理逻辑。

`int("abc")` 通常会抛出什么异常？ :: 会抛出 `ValueError`。

除数为 0 时通常会抛出什么异常？ :: 会抛出 `ZeroDivisionError`。

`except ValueError as e:` 中的 `e` 是什么？ :: `e` 是捕获到的异常对象。

`print(e)` 打印的是什么？ :: 打印的是异常对象的字符串表现形式，通常是错误信息。

异常对象中的参数通常保存在哪里？ :: 保存在异常对象的 `args` 元组中。

`raise TooHighError("Height too high")` 后，捕获到的 `e.args` 是什么？ :: 是 `("Height too high",)`。

为什么 `("Height too high",)` 后面有逗号？ :: 因为单元素元组必须带逗号。

`raise TooHighError("Height too high", 120)` 后，`e.args` 是什么？ :: 是 `("Height too high", 120)`。

如果异常对象有多个参数，`print(e)` 通常会显示什么？ :: 通常会显示类似元组的形式，例如 `('Height too high', 120)`。

`else` 在 `try/except` 中什么时候执行？ :: 只有 `try` 中没有发生异常时才执行。

`finally` 在 `try/except` 中什么时候执行？ :: 无论是否发生异常都会执行。

`raise` 的作用是什么？ :: 主动抛出异常。

`raise` 一般用于什么场景？ :: 一般用于检测到非法数据或业务规则不满足时主动终止当前流程。

`raise` 是捕获异常还是主动抛出异常？ :: 是主动抛出异常。

主动抛出异常通常会配合哪些语句使用？ :: 通常配合 `if` 等条件判断使用。

## 自定义异常

如何定义自定义异常？ :: 定义一个继承自 `Exception` 的类，例如 `class TooHighError(Exception): pass`。

为什么自定义异常要继承 `Exception`？ :: 因为它需要成为 Python 异常体系中的一种异常类型，才能被 `raise` 和 `except` 使用。

`class InsufficientFundsError(Exception): pass` 表示什么？ :: 表示定义了一个自定义异常类型，用来表示余额不足错误。

自定义异常的好处是什么？ :: 可以让业务错误有明确类型，方便调用方精准捕获和处理。

为什么 `raise InsufficientFundsError(...)` 比 `print("余额不足")` 更适合工程项目？ :: 因为 `raise` 能让调用方捕获并处理错误，而 `print` 只能输出信息，程序逻辑无法可靠感知错误。

函数或方法内部发现错误时，通常使用==raise==主动抛出异常。

调用可能抛出异常的函数时，通常使用==try/except==捕获异常。

异常通常在哪里抛出，在哪里捕获？ :: 通常在发现问题的函数或方法内部抛出，在调用它的地方捕获。

`withdraw` 方法里余额不足时适合抛出什么异常？ :: 适合抛出自定义异常 `InsufficientFundsError`。

`try: account.withdraw(150) except InsufficientFundsError:` 中，异常是在哪里捕获的？ :: 是在调用 `withdraw` 方法的函数外部捕获的。

如果 `account.withdraw(50)` 没有触发异常，`except` 代码会执行吗？ :: 不会执行。

## 类与异常结合

`BankAccount` 类中，`owner` 和 `balance` 应该保存为什么？ :: 应该保存为对象属性，例如 `self.owner` 和 `self.balance`。

`deposit(amount)` 方法的作用是什么？ :: 增加当前账户对象的余额。

`withdraw(amount)` 方法的作用是什么？ :: 从当前账户对象余额中扣除指定金额。

`withdraw(amount)` 中为什么要判断 `self.balance < amount`？ :: 因为如果余额小于取款金额，说明余额不足，不能继续扣款。

余额不足时应该使用什么语句？ :: 使用 `raise InsufficientFundsError("Insufficient funds.")` 主动抛出异常。

如果初始余额为 100，先取 30，再取 80，为什么第二次取款会失败？ :: 因为取 30 后余额为 70，而 70 小于 80，所以余额不足。

`deposit` 和 `withdraw` 为什么可以返回 `self.balance`？ :: 因为这样调用后可以直接得到更新后的余额。

为什么要检查 `amount <= 0`？ :: 因为存款或取款金额应该是正数，负数或零属于非法输入。

非法金额可以抛出什么内置异常？ :: 可以抛出 `ValueError`。

业务错误适合用==自定义异常==表达。

参数格式或数值不合法，常用内置异常==ValueError==表达。

## 类型标注

`owner: str` 表示什么？ :: 表示 `owner` 参数期望是字符串类型。

`balance: float` 表示什么？ :: 表示 `balance` 参数期望是浮点数类型。

`skills: list[str]` 表示什么？ :: 表示 `skills` 期望是一个列表，列表元素是字符串。

`def has_skill(self, skill: str) -> bool:` 中的 `-> bool` 表示什么？ :: 表示该方法期望返回布尔值 `True` 或 `False`。

`def deposit(self, amount: float) -> None:` 中的 `-> None` 表示什么？ :: 表示该方法不返回有意义的结果。

类型标注的主要作用是提高代码的==可读性==、==提示能力==和==静态检查能力==。

## 记忆口诀

函数定义里的 `*` 是==打包==，函数调用里的 `*` 是==解包==。

类是==模板==，对象是==实例==，`self` 是==当前对象==。

属性是对象的==数据==，方法是对象的==行为==。

`try` 是==尝试==，`except` 是==捕获==，`raise` 是==主动抛出==。

异常对象 `e` 的类型是==异常类==，错误信息通常存在==e.args==中。
