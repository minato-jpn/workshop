# スキルの管理と使い方

このリポジトリでは、Claude Code のスキルを **APM（Agent Package Manager）** で管理する。

## 1. 構成

| 場所 | 役割 | git 管理 |
|---|---|---|
| `.apm/skills/<name>/` | 自作スキルの**原本**。編集はここだけで行う | する |
| `apm.yml` | 外部スキルの依存と配置先（`targets: claude`）の宣言 | する |
| `apm.lock.yaml` | 依存を解決したコミットの固定 | する |
| `.claude/skills/` | `apm install` が生成する配置先。**直接編集しない** | しない（`.gitignore`） |
| `apm_modules/` | APM の作業用キャッシュ | しない |

clone 直後や別マシンでは `apm install`（CI なら `apm install --frozen`）を実行すると、`.claude/skills/` が復元される。

## 2. 入っているスキル

### 自作（`.apm/skills/`）

| スキル | 用途 |
|---|---|
| `lt-content` | LT の発表内容を、インタビューから作る（テーマ候補 → 深掘り → 台本の下書き） |
| `lt-deck` | 話した内容のメモから、発表原稿 → HTML スライド → レビューまでを作る |
| `skill-forge` | 複数ペインで分担した作業を、再利用できるスキルにまとめる |

LT の流れは `lt-content` → `lt-deck`。`skill-forge` は、スキル自体を作る・直すときに使う。

### 外部（`apm.yml` の依存）

| スキル | 出どころ | 用途 |
|---|---|---|
| `html-ppt` | `lewislulu/html-ppt-skill` | HTML 形式のスライドを作る（`lt-deck` が利用） |
| `slidev` | `slidevjs/slidev/skills/slidev` | Slidev（Markdown + Vue）でスライドを作る |
| `astryx` | `meta/astryx/plugins/astryx/skills/astryx` | Astryx（React のデザインシステム）で UI を作る。CLI の `astryx build` などを使う手順を指示する |
| `ponytail` | `DietrichGebert/ponytail/skills/ponytail` | 最小の変更で解く「怠け者のシニア開発者」モード |

## 3. スキルの呼び出し方

- **自動**: 依頼の内容がスキルの `description` に合うと、Claude が自動で使う。
- **明示**: `/スキル名`（例: `/lt-content`）で呼び出す。

## 4. よく使う操作

### 外部スキルを追加する
```bash
apm install <owner>/<repo>[/<path>]    # 例: apm install slidevjs/slidev/skills/slidev
```
`apm.yml` と `apm.lock.yaml` が更新される。**この2つをコミットする**。入れる前に `--dry-run` で確認できる。リポジトリ内のスキルの場所は `SKILL.md` を探す。

### 外部スキルを外す
```bash
apm uninstall <owner>/<repo>[/<path>]
```

### 自作スキルを直す
1. `.apm/skills/<name>/` を編集する。
2. `apm install` で `.claude/skills/` に反映する。
3. `.apm/` の変更をコミットする。

`.claude/skills/` 側を直接編集すると、次の `apm install` で上書きされる。

### 外部スキルを更新する
```bash
apm outdated      # 上流との差を確認
apm update        # 最新に更新して apm.lock.yaml を書き換える
```

### 状態を確認する
```bash
apm install --frozen   # ロックどおりか、配置済みファイルが一致しているか
apm audit              # 隠し Unicode や手編集によるドリフトの検出
apm find <file>        # 配置されたファイルが、どのパッケージ由来かを辿る
```

## 5. 注意点

- **使えない `npx skills add`**: スキルを `npx skills add` で `.claude/skills/` に直接入れない。APM の管理から外れる。
- **上流の消失**: 外部スキルの上流が消えることがある（例: `nvidia/skills` の cuopt スキル）。必要なスキルは `apm.lock.yaml` でコミットを固定しているが、使わなくなったものは早めに外す。
- **導入前の確認**: 第三者のスキルは、`SKILL.md` を読んでから入れる。
- **ピン留め**: `apm install` は「unpinned」の警告を出す。`apm.yml` で `owner/repo#<commit>` と書くと、更新時にも固定できる。
- **Slidev と Astryx の前提**: `slidev` スキルは `package.json` の `@slidev/cli` と組み合わせて使う。`astryx` スキルは、`@astryxdesign/core` と `@astryxdesign/cli` を入れたプロジェクトで使う。
