# Python Day 3：CSV、Excel、JSON 格式转换知识卡片

本卡片整理 Day 3 的核心内容：使用 pandas 读取和写入 CSV、Excel、JSON 文件，并通过统一的 DataFrame 中间表示完成格式转换。重点是掌握三类文件的读写方法、路径后缀判断、中文编码处理，以及如何保证同一输入重复运行得到一致输出。

## Day 3 总目标

Day 3 的主要任务是什么？ :: 完成 CSV、Excel、JSON 三类格式转换脚本。

Day 3 的验收要求是什么？ :: 同一输入重复运行得到一致输出。

CSV、Excel、JSON 三种格式转换的核心思路是什么？ :: 先统一读成 DataFrame，再从 DataFrame 输出成目标格式。

为什么要先把 CSV、Excel、JSON 都读成 DataFrame？ :: 因为 DataFrame 是统一的中间表示，方便清洗、整理和转换数据。

DataFrame 在格式转换中扮演什么角色？ :: 扮演中间统一表示的角色。

三类文件转换的通用流程是什么？ :: 输入文件 -> DataFrame -> 输出文件。

把不同输入格式统一成 DataFrame 的好处是什么？ :: 读取方式可以不同，但清洗逻辑可以统一写一套。

Day 3 中，清洗和标准化逻辑最好写在哪里？ :: 写在 DataFrame 层，也就是读入后、写出前。

## CSV 读写

CSV 文件可以理解成什么？ :: 可以理解成用逗号分隔字段的纯文本表格文件。

CSV 的常见后缀是什么？ :: `.csv`。

用 pandas 读取 CSV 怎么写？ :: `df = pd.read_csv("input.csv")`。

用 pandas 保存 CSV 怎么写？ :: `df.to_csv("output.csv", index=False, encoding="utf-8-sig")`。

`to_csv()` 中 `index=False` 的作用是什么？ :: 不把 DataFrame 左侧索引保存成额外一列。

保存含中文的 CSV 时，为什么常用 `encoding="utf-8-sig"`？ :: 可以减少 Excel 打开中文 CSV 时乱码的问题。

CSV 本质上是==文本文件==。

保存 CSV 时不想输出索引，应设置==index=False==。

保存中文 CSV 时常用编码==utf-8-sig==。

## Excel 读写

Excel 文件的常见后缀是什么？ :: `.xlsx`，也可能是 `.xls`。

用 pandas 读取 Excel 怎么写？ :: `df = pd.read_excel("input.xlsx")`。

用 pandas 保存 Excel 怎么写？ :: `df.to_excel("output.xlsx", index=False)`。

读取指定 Excel 工作表怎么写？ :: `df = pd.read_excel("input.xlsx", sheet_name="Sheet1")`。

保存到指定 Excel 工作表怎么写？ :: `df.to_excel("output.xlsx", sheet_name="cleaned_data", index=False)`。

Excel 文件可以包含多个什么？ :: 多个工作表 sheet。

`sheet_name` 参数的作用是什么？ :: 指定读取或写入的 Excel 工作表名称。

保存 Excel 时不想输出索引，应设置==index=False==。

## JSON 读写

JSON 常用于什么场景？ :: 常用于程序之间交换结构化数据。

JSON 的常见后缀是什么？ :: `.json`。

常见的表格型 JSON 结构是什么？ :: 列表字典结构，例如 `[{"name": "Alice"}, {"name": "Bob"}]`。

用 pandas 读取 JSON 怎么写？ :: `df = pd.read_json("input.json")`。

用 pandas 保存 JSON 怎么写？ :: `df.to_json("output.json", orient="records", force_ascii=False, indent=2)`。

`orient="records"` 的作用是什么？ :: 把 DataFrame 保存成列表字典结构。

`force_ascii=False` 的作用是什么？ :: 让中文直接显示，不强制转成 Unicode 转义字符。

`indent=2` 的作用是什么？ :: 让 JSON 输出带 2 个空格缩进，方便阅读。

如果不设置 `force_ascii=False`，中文可能会变成什么形式？ :: 可能会变成 Unicode 转义形式，例如 `\u4e0a\u6d77`。

设置 `force_ascii=False` 后，中文会如何显示？ :: 会直接显示为中文，例如 `"上海"`。

JSON 输出中，`orient="records"` 对应的结构是==列表字典==。

JSON 输出中，`indent=2` 用于==格式化缩进==。

JSON 输出中，`force_ascii=False` 用于==中文正常显示==。

## pathlib 与文件后缀判断

Python 中处理路径推荐使用什么模块？ :: 推荐使用 `pathlib` 模块。

从 `pathlib` 导入 `Path` 怎么写？ :: `from pathlib import Path`。

`Path(file_path)` 的作用是什么？ :: 把字符串路径转换成路径对象。

`path.suffix` 的作用是什么？ :: 获取文件后缀。

`Path("input.csv").suffix` 的结果是什么？ :: `".csv"`。

`Path("resume.JSON").suffix` 的结果是什么？ :: `".JSON"`。

`Path("resume.JSON").suffix.lower()` 的结果是什么？ :: `".json"`。

为什么要对文件后缀调用 `.lower()`？ :: 为了兼容大写或混合大小写后缀，例如 `.CSV`、`.JSON`。

`Path("data/input.xlsx").suffix.lower()` 的结果是什么？ :: `".xlsx"`。

文件后缀判断常用于什么？ :: 根据输入或输出文件后缀自动选择读取或写入方式。

## read_table 函数

`read_table(file_path)` 的作用是什么？ :: 根据文件后缀读取 CSV、Excel 或 JSON，并返回 DataFrame。

`read_table()` 返回值类型通常标注为什么？ :: `pd.DataFrame`。

`def read_table(file_path: str) -> pd.DataFrame:` 中，`file_path: str` 表示什么？ :: 表示输入参数 `file_path` 期望是字符串路径。

`def read_table(file_path: str) -> pd.DataFrame:` 中，`-> pd.DataFrame` 表示什么？ :: 表示函数返回一个 pandas DataFrame。

`read_table()` 中如果后缀是 `.csv`，应该调用什么？ :: `pd.read_csv(path)`。

`read_table()` 中如果后缀是 `.xlsx` 或 `.xls`，应该调用什么？ :: `pd.read_excel(path)`。

`read_table()` 中如果后缀是 `.json`，应该调用什么？ :: `pd.read_json(path)`。

`read_table()` 遇到不支持的文件后缀时应该怎么做？ :: 主动抛出 `ValueError`。

不支持的文件类型可以抛出什么异常？ :: 可以抛出 `ValueError`。

`raise ValueError(f"Unsupported file type: {suffix}")` 的作用是什么？ :: 主动告诉调用者文件类型不受支持。

为什么 `read_table()` 中要用 `elif suffix in [".xlsx", ".xls"]`？ :: 因为 Excel 文件可能有 `.xlsx` 或 `.xls` 两种常见后缀。

读取逻辑应根据==文件后缀==选择。

不支持的输入格式应使用==raise ValueError==主动报错。

## write_table 函数

`write_table(df, file_path)` 的作用是什么？ :: 根据输出文件后缀，把 DataFrame 保存成 CSV、Excel 或 JSON。

`write_table()` 通常返回什么？ :: 通常不返回有意义的值，返回类型可标注为 `None`。

`def write_table(df: pd.DataFrame, file_path: str) -> None:` 中，`df: pd.DataFrame` 表示什么？ :: 表示参数 `df` 期望是 pandas DataFrame。

`write_table()` 中如果后缀是 `.csv`，应该调用什么？ :: `df.to_csv(path, index=False, encoding="utf-8-sig")`。

`write_table()` 中如果后缀是 `.xlsx` 或 `.xls`，应该调用什么？ :: `df.to_excel(path, index=False)`。

`write_table()` 中如果后缀是 `.json`，应该调用什么？ :: `df.to_json(path, orient="records", force_ascii=False, indent=2)`。

`write_table()` 遇到不支持的输出后缀时应该怎么做？ :: 主动抛出 `ValueError`。

输出 CSV 时为什么要设置 `index=False`？ :: 为了避免输出多余索引列，保证结果更干净稳定。

输出 Excel 时为什么要设置 `index=False`？ :: 为了避免把 DataFrame 索引写入 Excel 文件。

输出 JSON 时为什么要设置固定的 `orient` 和 `indent`？ :: 为了保证输出结构和格式稳定。

写出逻辑应根据==输出文件后缀==选择。

## convert_file 函数

`convert_file(input_path, output_path)` 的作用是什么？ :: 读取输入文件，必要时标准化 DataFrame，然后写出为目标格式。

最简单的 `convert_file()` 结构是什么？ :: `df = read_table(input_path)`，然后 `write_table(df, output_path)`。

为什么 `convert_file()` 中可以插入 `normalize_table(df)`？ :: 因为读入后、写出前正适合做字段统一、排序和清洗。

CSV 转 JSON 的核心流程是什么？ :: `read_csv -> DataFrame -> to_json`。

JSON 转 Excel 的核心流程是什么？ :: `read_json -> DataFrame -> to_excel`。

Excel 转 CSV 的核心流程是什么？ :: `read_excel -> DataFrame -> to_csv`。

`convert_file("input.csv", "output.json")` 表示什么？ :: 把 CSV 文件转换成 JSON 文件。

`convert_file("input.json", "output.xlsx")` 表示什么？ :: 把 JSON 文件转换成 Excel 文件。

`convert_file("input.xlsx", "output.csv")` 表示什么？ :: 把 Excel 文件转换成 CSV 文件。

## normalize_table 标准化

`normalize_table(df)` 的作用是什么？ :: 对 DataFrame 做标准化处理，使输出字段、顺序和行顺序稳定。

为什么在 `normalize_table()` 开头常写 `df = df.copy()`？ :: 为了避免直接修改传入的原始 DataFrame。

`df.columns = df.columns.str.strip()` 的作用是什么？ :: 去掉所有列名前后空格。

为什么要清理列名前后空格？ :: 因为真实数据的列名可能有隐藏空格，影响字段匹配。

`required_columns = ["name", "skills", "years", "city"]` 表示什么？ :: 表示最终输出需要包含的标准字段。

如果标准字段不存在，如何补齐？ :: 如果 `col not in df.columns`，就执行 `df[col] = None`。

补齐缺失字段的目的是什么？ :: 保证不同来源的数据输出字段结构一致。

`df = df[required_columns]` 的作用是什么？ :: 只保留标准字段，并固定字段顺序。

为什么要固定字段顺序？ :: 为了让重复运行和不同来源输入的输出结构一致。

`normalize_table()` 中常做的标准化包括==清理列名==、==补齐字段==、==固定字段顺序==、==固定行顺序==。

## 排序与重置索引

`df.sort_values(by="name")` 的作用是什么？ :: 按 `name` 列对 DataFrame 行进行排序。

`sort_values(by="name")` 默认会不会重排索引？ :: 不会，排序后会保留原来的索引。

`reset_index(drop=True)` 的作用是什么？ :: 重新生成从 0 开始的索引，并丢弃旧索引。

`drop=True` 的作用是什么？ :: 丢弃旧索引，不把旧索引保存成一列。

`df.sort_values(by="name").reset_index(drop=True)` 做了哪两件事？ :: 先按 `name` 排序，再重置索引并丢弃旧索引。

为什么要在输出前排序？ :: 为了固定行顺序，使重复运行更容易得到一致输出。

为什么排序后要重置索引？ :: 为了让输出索引干净连续，避免保留旧索引顺序。

如果原数据顺序是 Bob、Alice、Cindy，按 `name` 排序后顺序是什么？ :: Alice、Bob、Cindy。

如果排序后不重置索引，左侧索引可能会怎样？ :: 可能仍然是原来的索引顺序，例如 1、0、2。

固定行顺序常用==sort_values==。

重排索引常用==reset_index(drop=True)==。

## 一致输出

“同一输入重复运行得到一致输出”是什么意思？ :: 同一个输入文件，多次运行脚本后，输出内容和格式应保持一致。

为什么 Day 3 要强调一致输出？ :: 因为转换脚本应可复现，便于测试、验收和后续自动化处理。

保证一致输出的方法有哪些？ :: 固定字段顺序、固定行顺序、不输出随机值、不输出运行时间、不保存索引、固定 JSON 格式。

为什么不要输出随机值？ :: 因为随机值会导致每次运行结果不同。

为什么不要输出运行时间？ :: 因为运行时间每次不同，会破坏输出一致性。

为什么保存 CSV 时不要保存 index？ :: 因为索引可能引入额外列，影响输出稳定性和可读性。

为什么 JSON 要设置固定的 `orient` 和 `indent`？ :: 为了保证 JSON 结构和排版稳定。

固定字段顺序靠==df[required_columns]==。

固定行顺序靠==sort_values==。

固定 JSON 结构靠==orient="records"==。

固定 JSON 排版靠==indent=2==。

## 异常与健壮性

格式转换脚本中为什么需要异常处理？ :: 因为用户可能传入不支持的文件类型或错误路径。

不支持文件类型时为什么不直接 `print`？ :: 因为 `raise` 可以让调用方捕获和处理错误，而 `print` 只能显示信息。

`ValueError` 适合表达什么问题？ :: 适合表达参数值不合法，例如文件类型不支持。

`Unsupported file type: .txt` 表示什么？ :: 表示用户传入了当前脚本不支持的 `.txt` 文件。

`read_table()` 和 `write_table()` 中的异常属于主动抛出还是捕获？ :: 属于主动抛出异常。

调用 `convert_file()` 的外部代码可以如何处理异常？ :: 可以用 `try/except ValueError as e:` 捕获并提示用户。

## Day 3 完整结构

Day 3 脚本通常包含哪些函数？ :: `read_table()`、`write_table()`、`normalize_table()`、`convert_file()`。

`read_table()` 负责什么？ :: 负责按输入文件后缀读取数据。

`write_table()` 负责什么？ :: 负责按输出文件后缀保存数据。

`normalize_table()` 负责什么？ :: 负责标准化 DataFrame，使输出一致。

`convert_file()` 负责什么？ :: 负责串联读取、标准化和写出流程。

推荐的脚本分层方式是什么？ :: 读取一层、标准化一层、写出一层、转换调度一层。

为什么要把读取和写出封装成函数？ :: 方便复用、测试和维护。

为什么不要把所有代码都写在一起？ :: 因为函数化后结构更清晰，也更容易定位问题。

## 常见代码片段

读取 CSV 的代码是什么？ :: `df = pd.read_csv("input.csv")`。

读取 Excel 的代码是什么？ :: `df = pd.read_excel("input.xlsx")`。

读取 JSON 的代码是什么？ :: `df = pd.read_json("input.json")`。

保存 CSV 的代码是什么？ :: `df.to_csv("output.csv", index=False, encoding="utf-8-sig")`。

保存 Excel 的代码是什么？ :: `df.to_excel("output.xlsx", index=False)`。

保存 JSON 的代码是什么？ :: `df.to_json("output.json", orient="records", force_ascii=False, indent=2)`。

获取文件后缀的代码是什么？ :: `suffix = Path(file_path).suffix.lower()`。

判断 CSV 后缀的代码是什么？ :: `if suffix == ".csv":`。

判断 Excel 后缀的代码是什么？ :: `elif suffix in [".xlsx", ".xls"]:`。

判断 JSON 后缀的代码是什么？ :: `elif suffix == ".json":`。

抛出不支持文件类型异常的代码是什么？ :: `raise ValueError(f"Unsupported file type: {suffix}")`。

补齐标准字段的代码逻辑是什么？ :: 遍历 `required_columns`，如果字段不存在，就添加该列并赋值为 `None`。

固定字段顺序的代码是什么？ :: `df = df[required_columns]`。

固定行顺序和重置索引的代码是什么？ :: `df = df.sort_values(by="name").reset_index(drop=True)`。

## Day 3 记忆口诀

三类格式转换的核心是==先读成 DataFrame，再写出目标格式==。

CSV 读取用==pd.read_csv==，写出用==to_csv==。

Excel 读取用==pd.read_excel==，写出用==to_excel==。

JSON 读取用==pd.read_json==，写出用==to_json==。

路径后缀用==Path(file_path).suffix.lower()==获取。

CSV 中文不乱码常用==utf-8-sig==。

JSON 中文正常显示用==force_ascii=False==。

JSON 列表字典结构用==orient="records"==。

不保存索引用==index=False==。

不支持格式用==raise ValueError==。

一致输出靠==固定字段顺序==、==固定行顺序==、==固定输出格式==。

排序用==sort_values==，重置索引用==reset_index(drop=True)==。
