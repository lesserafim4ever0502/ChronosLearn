# Python Day 2：pandas 数据处理知识卡片

本卡片整理 Day 2 的 pandas 核心知识，重点覆盖 DataFrame / Series、行列选择、条件筛选、缺失值处理、文本字段清洗、groupby 聚合、字段统一与 CSV 中文编码。适合用于 JD / 简历样例数据清洗前的快速复习和制卡记忆。

## pandas 基础概念

pandas 主要用来处理什么类型的数据？ :: pandas 主要用来处理表格型数据，例如 CSV、Excel、JSON 中的结构化数据。

pandas 可以简单理解成什么？ :: 可以理解成 Python 里的 Excel，但更适合批量清洗、筛选、统计和转换数据。

pandas 中最核心的二维表结构是什么？ :: `DataFrame`。

pandas 中的一维数据结构是什么？ :: `Series`。

DataFrame 可以理解成什么？ :: 可以理解成一张二维表，由行、列和单元格组成。

Series 可以理解成什么？ :: 可以理解成 DataFrame 中的一列，或者一组带索引的一维数据。

`df["name"]` 取出来通常是什么类型？ :: 通常是 `Series`。

`df[["name", "skills"]]` 取出来通常是什么类型？ :: 通常是 `DataFrame`。

DataFrame 由多个==Series==组成。

DataFrame 左侧的 0、1、2 通常叫做==索引 index==。

DataFrame 上方的字段名通常叫做==列名 columns==。

创建 DataFrame 常用什么函数？ :: 常用 `pd.DataFrame(data)`。

使用 pandas 时通常如何导入？ :: 通常写 `import pandas as pd`。

## 查看数据

查看 DataFrame 前 5 行使用什么方法？ :: 使用 `df.head()`。

查看 DataFrame 的行数和列数使用什么属性？ :: 使用 `df.shape`。

`df.shape` 返回 `(100, 5)` 表示什么？ :: 表示 DataFrame 有 100 行、5 列。

查看每列数据类型使用什么属性？ :: 使用 `df.dtypes`。

查看字段、非空数量和数据类型使用什么方法？ :: 使用 `df.info()`。

查看数值列统计信息使用什么方法？ :: 使用 `df.describe()`。

查看当前列名使用什么属性？ :: 使用 `df.columns`。

把列名转成普通列表可以怎么写？ :: 可以写 `list(df.columns)`。

## loc 与 iloc

`loc` 是按什么取数据？ :: `loc` 按标签 label 取数据，也常用于条件筛选。

`iloc` 是按什么取数据？ :: `iloc` 按整数位置 integer position 取数据。

`df.loc[行, 列]` 中第一个参数表示什么？ :: 表示要选择的行。

`df.loc[行, 列]` 中第二个参数表示什么？ :: 表示要选择的列。

`df.iloc[行位置, 列位置]` 中的位置从几开始？ :: 从 0 开始。

`df.iloc[0]` 表示什么？ :: 表示取第 0 行，也就是第一行。

`df.iloc[:, 0]` 表示什么？ :: 表示取所有行的第 0 列，也就是第一列。

`df.loc[:, "name"]` 表示什么？ :: 表示取所有行的 `name` 列。

`df.loc[0, "name"]` 表示什么？ :: 表示取索引标签为 0 的行、`name` 列的单元格。

`df.iloc[0, 1]` 表示什么？ :: 表示取第 0 行、第 1 列的单元格。

`df.loc[[0, 2], ["name", "skills"]]` 表示什么？ :: 表示取索引标签为 0 和 2 的行，以及 `name`、`skills` 两列。

`df.iloc[[0, 2], [0, 1]]` 表示什么？ :: 表示取第 0 和第 2 行，以及第 0 和第 1 列。

`df.iloc[0:2, 0:2]` 会不会包含右边界 2？ :: 不包含，切片右边界不包含。

`loc` 更适合==标签选择==和==条件筛选==。

`iloc` 更适合==整数位置选择==。

默认索引是 0、1、2 时，`loc[0]` 和 `iloc[0]` 看起来类似，但含义是否相同？ :: 含义不同。`loc[0]` 按标签 0，`iloc[0]` 按第 0 个位置。

如果 DataFrame 索引改成 `["a", "b", "c"]`，第一行用 `loc` 怎么取？ :: 使用 `df.loc["a"]`。

如果 DataFrame 索引改成 `["a", "b", "c"]`，第一行用 `iloc` 怎么取？ :: 使用 `df.iloc[0]`。

## 条件筛选

pandas 条件筛选的核心套路是什么？ :: 先生成布尔 Series，再把布尔 Series 传给 `df.loc[...]`。

`df["years"] >= 3` 返回什么？ :: 返回一个布尔 Series，表示每一行是否满足 `years >= 3`。

带索引的 pandas 布尔 Series 长什么样？ :: 左边是索引，右边是 `True/False`，例如 `0 True, 1 False`。

`df.loc[df["years"] >= 3]` 表示什么？ :: 表示筛选出 `years` 大于等于 3 的行。

筛选 `skills` 包含 `"Python"` 的行怎么写？ :: `df.loc[df["skills"].str.contains("Python", na=False)]`。

`.str.contains("Python")` 返回什么？ :: 返回一个布尔 Series，表示每一行字符串是否包含 `"Python"`。

多条件筛选中，逻辑与使用什么符号？ :: 使用 `&`。

多条件筛选中，逻辑或使用什么符号？ :: 使用 `|`。

pandas 多条件筛选时为什么每个条件要加括号？ :: 因为 `&`、`|` 的优先级要求明确分组，不加括号容易报错或逻辑错误。

筛选 `years >= 3` 且 `skills` 包含 `"Python"` 的行怎么写？ :: `df.loc[(df["years"] >= 3) & (df["skills"].str.contains("Python", na=False))]`。

筛选 `skills` 包含 `"FastAPI"` 且 `years < 3` 的人的 `name` 列怎么写？ :: `df.loc[(df["years"] < 3) & (df["skills"].str.contains("FastAPI", na=False)), "name"]`。

`loc` 可以直接接布尔 Series 吗？ :: 可以。

`iloc` 是否推荐直接接 pandas 布尔 Series？ :: 不推荐。`iloc` 主要接整数位置，若要用布尔条件通常需要转成数组。

如果非要让 `iloc` 使用布尔条件，可以怎么写？ :: 可以写 `df.iloc[(df["years"] >= 3).to_numpy()]`。

按条件筛选时优先使用==loc==。

按整数位置取值时使用==iloc==。

## 缺失值处理

pandas 中常见的缺失值形式有哪些？ :: 常见有 `None` 和 `NaN`。

判断整个 DataFrame 哪些位置是缺失值用什么方法？ :: 使用 `df.isna()`。

`df.isna()` 返回什么？ :: 返回一个布尔 DataFrame，缺失位置为 `True`，非缺失位置为 `False`。

判断某一列是否缺失怎么写？ :: `df["列名"].isna()`。

判断某一列是否非缺失怎么写？ :: `df["列名"].notna()`。

筛选 `city` 缺失的行怎么写？ :: `df.loc[df["city"].isna()]`。

筛选 `city` 不缺失的行怎么写？ :: `df.loc[df["city"].notna()]`。

填充缺失值使用什么方法？ :: 使用 `fillna()`。

把 `city` 缺失值填成 `"Unknown"` 怎么写？ :: `df["city"] = df["city"].fillna("Unknown")`。

把 `years` 缺失值填成 0 怎么写？ :: `df["years"] = df["years"].fillna(0)`。

删除缺失值使用什么方法？ :: 使用 `dropna()`。

`df.dropna()` 默认会删除什么行？ :: 默认删除任何包含缺失值的行。

只根据 `skills` 和 `years` 两列删除缺失行怎么写？ :: `df.dropna(subset=["skills", "years"])`。

`df.dropna(subset=["city"])` 的含义是什么？ :: 删除 `city` 缺失的行，保留 `city` 不缺失的行。

`fillna()` 默认会不会直接修改原 DataFrame？ :: 默认不会，通常需要赋值回去。

修改某列缺失值后想保存结果，推荐怎么写？ :: `df["col"] = df["col"].fillna(value)`。

`isna()` 和 `notna()` 的关系是什么？ :: `isna()` 判断是否为空，`notna()` 判断是否非空，二者相反。

## 文本字段处理

pandas 中对一整列文本使用字符串方法时通常通过什么访问器？ :: 通过 `.str` 访问器。

普通字符串 `"Python".lower()` 对应到 pandas 一列文本怎么写？ :: `df["skills"].str.lower()`。

把 `skills` 列全部转小写怎么写？ :: `df["skills"] = df["skills"].str.lower()`。

去掉 `city` 列字符串前后空格怎么写？ :: `df["city"] = df["city"].str.strip()`。

`.str.strip()` 会去掉中间空格吗？ :: 不会，只去掉前后空格。

把 `skills` 中的 `/` 替换成 `,` 怎么写？ :: `df["skills"] = df["skills"].str.replace("/", ",", regex=False)`。

`.str.replace("/", ",", regex=False)` 中 `regex=False` 表示什么？ :: 表示按普通字符串替换，不按正则表达式处理。

把 `skills` 按逗号拆成列表怎么写？ :: `df["skill_list"] = df["skills"].str.split(",")`。

`"Python,pandas"` 经过 `.str.split(",")` 后变成什么？ :: 变成 `["Python", "pandas"]`。

`.str.contains("python", na=False)` 中 `na=False` 的作用是什么？ :: 遇到缺失值时当作 `False`，避免空值影响筛选。

为什么筛选文本时常写 `na=False`？ :: 因为文本列可能有缺失值，`na=False` 可以让缺失值不匹配目标文本。

`Series[str]` 可以使用==.str.contains()==。

`Series[list]` 不适合使用==.str.contains()==。

如果 `skill_list` 列中每个元素是列表，判断是否包含 `"fastapi"` 可以怎么写？ :: `df.loc[df["skill_list"].apply(lambda skills: "fastapi" in skills)]`。

为什么 `df["skill_list"].str.contains("fastapi")` 不合适？ :: 因为 `skill_list` 中每个元素是列表，不是字符串。

文本清洗常见流程包括哪些？ :: 填充缺失值、去空格、统一分隔符、统一大小写、拆分成列表。

清洗技能字段时，把大小写统一的目的是什么？ :: 方便后续匹配，例如统一用 `"python"` 匹配不同写法的 Python。

## value_counts 与 groupby

统计某一列各值出现次数使用什么方法？ :: 使用 `value_counts()`。

`df["city"].value_counts()` 返回什么类型？ :: 返回 `Series`。

`value_counts()` 返回的 Series 中，index 和 value 分别是什么？ :: index 是唯一值，value 是出现次数。

`df.groupby("city")` 直接打印会显示具体分组数据吗？ :: 不会，只会显示一个 `DataFrameGroupBy` 对象信息。

为什么 `df.groupby("city")` 直接打印不显示具体结果？ :: 因为它只是创建了分组对象，还没有执行聚合计算。

`groupby` 可以理解成什么？ :: 可以理解成先按某列把数据分成若干组，然后再对每组做统计。

按城市分组后统计每组人数怎么写？ :: `df.groupby("city").size()`。

`df.groupby("city").size()` 返回什么类型？ :: 通常返回 `Series`。

统计每个城市平均工作年限怎么写？ :: `df.groupby("city")["years"].mean()`。

统计每个城市最大工作年限怎么写？ :: `df.groupby("city")["years"].max()`。

统计每个城市最小工作年限怎么写？ :: `df.groupby("city")["years"].min()`。

统计每个城市工作年限总和怎么写？ :: `df.groupby("city")["years"].sum()`。

`groupby("city")["years"].mean()` 中，`"city"` 的作用是什么？ :: 表示按照 `city` 列分组。

`groupby("city")["years"].mean()` 中，`"years"` 的作用是什么？ :: 表示对每个分组中的 `years` 列求平均值。

`size()` 和 `count()` 的区别是什么？ :: `size()` 统计组内总行数，包括 NaN；`count()` 统计非缺失值数量，不包括 NaN。

`df.groupby("city").size()` 会统计 NaN 行吗？ :: 会统计行数，不关心某些列是否为 NaN。

`df.groupby("city")["years"].count()` 会统计 `years` 中的 NaN 吗？ :: 不会，`count()` 不统计 NaN。

把 `groupby().size()` 的结果转成 DataFrame 可以怎么写？ :: `df.groupby("city").size().reset_index(name="count")`。

`reset_index(name="count")` 的作用是什么？ :: 把 Series 结果转成 DataFrame，并把统计列命名为 `count`。

常见聚合函数包括==mean==、==sum==、==max==、==min==、==count==、==size==。

## 字段统一与列处理

统一字段名常用什么方法？ :: 常用 `rename(columns={...})`。

把中文字段名改成英文字段名怎么写？ :: `df = df.rename(columns={"姓名": "name", "技能": "skills", "工作年限": "years"})`。

`rename()` 默认会不会直接修改原 DataFrame？ :: 默认不会，通常需要赋值回 `df`。

去掉所有列名前后空格怎么写？ :: `df.columns = df.columns.str.strip()`。

为什么要去掉列名前后空格？ :: 因为真实数据的列名可能有隐藏空格，影响字段匹配和重命名。

如果原始数据缺少某个标准字段，如何补齐？ :: 遍历标准字段列表，如果字段不在 `df.columns` 中，就添加该列并赋值为 `None`。

补齐缺失字段的代码怎么写？ :: `for col in required_columns: if col not in df.columns: df[col] = None`。

固定输出字段顺序怎么写？ :: `df = df[required_columns]`。

为什么要固定输出字段顺序？ :: 为了让不同来源的数据最终输出结构一致，方便后续处理和验收。

统一字段名的目的是什么？ :: 把不同来源、不同语言、不同写法的字段统一成标准字段。

例如 `["姓名", "技能", "工作年限"]` 可以统一成==["name", "skills", "years"]==。

## 缺失率统计

统计每列缺失率怎么写？ :: `df.isna().mean()`。

统计每列缺失率并显示成百分比怎么写？ :: `df.isna().mean() * 100`。

为什么 `df.isna().mean()` 可以计算缺失率？ :: 因为 `True` 可当作 1，`False` 可当作 0，平均值就是缺失比例。

`df.isna().mean()` 返回什么类型？ :: 返回一个 Series，每个字段对应一个缺失比例。

如果 `skills` 缺失率是 `0.25`，表示什么？ :: 表示 `skills` 列有 25% 的值缺失。

字段缺失率统计常用于什么场景？ :: 常用于数据质量检查和清洗验收。

## CSV 中文编码与保存

保存 DataFrame 为 CSV 使用什么方法？ :: 使用 `df.to_csv()`。

保存 CSV 时不保存索引怎么写？ :: `df.to_csv("output.csv", index=False)`。

为什么保存 CSV 时常写 `index=False`？ :: 因为通常不希望把 DataFrame 左侧索引保存成额外一列。

保存含中文的 CSV，推荐使用什么编码减少 Excel 打开乱码？ :: 推荐使用 `encoding="utf-8-sig"`。

完整保存中文 CSV 的常见写法是什么？ :: `df.to_csv("output.csv", index=False, encoding="utf-8-sig")`。

`encoding="utf-8-sig"` 的作用是什么？ :: 让 Excel 等软件打开中文 CSV 时更不容易乱码。

读取 CSV 常用什么方法？ :: `pd.read_csv("input.csv")`。

## Day 2 记忆口诀

DataFrame 是==二维表==，Series 是==一维列==。

`loc` 看==标签和条件==，`iloc` 看==整数位置==。

条件筛选三步：生成==布尔 Series==，交给==loc==，保留==True 行==。

缺失值判断用==isna/notna==，填充用==fillna==，删除用==dropna==。

文本列批量处理用==.str==。

文本包含判断用==str.contains==，遇到空值常加==na=False==。

分组统计先用==groupby==，再接==聚合函数==。

统计值出现次数用==value_counts==。

统计每组行数用==size==，统计非空值数量用==count==。

字段统一用==rename==，字段顺序固定用==df[required_columns]==。

CSV 中文不乱码常用==utf-8-sig==。
