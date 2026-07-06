/**
 * 文件树 Emoji 图标样式片段生成器
 * @author: 稻米鼠
 * @description: 生成文件树 Emoji 图标样式片段
 * @created: 2024-05-08
 * @updated: 2024-08-13
 * @version: 0.0.2
 */
const root = document.getElementById('File_Tree_Emoji_Icon_generator');
root.innerHTML = `
<div class="default_icon_switch_area">
  <label for="default_icon_switch">使用默认图标：</label><input type="checkbox" checked id="default_icon_switch">
</div>
<div class="fuzzy_match_area">
  <label for="fuzzy_match">使用模糊匹配：</label><input type="checkbox" checked id="fuzzy_match">
</div>
<div class="rule_input_area">
  <label for="rule_input">图标规则：</label><br>
  <textarea id="rule_input" placeholder="规则书写方法见上方说明..."></textarea>
</div>
<pre id="rule_output_area" class="hljs-code-block">
<code class="hljs css" lang="css">
</code>
</pre>
<style>
#rule_input {
  box-sizing: border-box;
  width: 100%;
  min-height: 9rem;
  padding: 1rem;
}
</style>
`
const default_icon_switch = root.querySelector('#default_icon_switch');
const fuzzy_match = root.querySelector('#fuzzy_match');
const rule_input = root.querySelector('#rule_input');
const rule_output = root.querySelector('#rule_output_area > code');

// const emojiReg = /^.*([\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F1E6}-\u{1F1FF}]).*$/u
const emojiReg = /^.*?(\p{Emoji}|[\u{1F000}-\u{1FBFF}]).*$/u

const generateSnippet = () => {
  const useDefaultIcon = default_icon_switch.checked;
  const ruleSrc = rule_input.value
  /** 储存用户定义的规则 */
  const rules = []
  ruleSrc.split('\n').forEach(line => {
    let match = line.match(/"([^"]+)".*"([^"]+)"/)
    if(match){
      rules.push({
        emoji: match[2].replace(emojiReg, '$1'),
        path: match[1]
      })
      return
    }
    match = line.match(/\[([^\]]+)\]\(([^)]+)\)/)
    if(match){
      rules.push({
        emoji: match[1].replace(emojiReg, '$1'),
        path: match[2]
      })
      return
    }
  })
  let code = `/**
 * 文件树 Emoji 图标 CSS Snippet
 * @ToolPage: https://zji.me/f3dd77e2-5650-497a-976c-b4a74612b500
 * @author: 稻米鼠
 * @generated: ${new Date().toLocaleDateString('zh-CN', {year: 'numeric', month: '2-digit', day: '2-digit',}).replace(/\//g, '-')}
 */
.nav-folder > .nav-folder-title > .nav-folder-title-content::before,
.nav-file > .nav-file-title > .nav-file-title-content::before {
  margin-right: .1rem;
}`
  if(useDefaultIcon){
    code += `
/** -------- 文件类型默认图标 -------- */
.nav-folder > .nav-folder-title > .nav-folder-title-content::before {
  content: "📂";
}
.is-collapsed > .nav-folder-title > .nav-folder-title-content::before {
  content: "📁";
}
.nav-file > .nav-file-title > .nav-file-title-content::before {
  content: "📄";
}
.nav-file > .nav-file-title[data-path$=".jpg"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".jpeg"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".png"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".gif"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".bmp"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".svg"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".webp"] > .nav-file-title-content::before {
  content: "🖼️";
}
.nav-file > .nav-file-title[data-path$=".css"] > .nav-file-title-content::before {
  content: "🎨";
}
.nav-file > .nav-file-title[data-path$=".js"] > .nav-file-title-content::before {
  content: "⚙️";
}
.nav-file > .nav-file-title[data-path$=".htm"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".html"] > .nav-file-title-content::before {
  content: "🌐";
}
.nav-file > .nav-file-title[data-path$=".canvas"] > .nav-file-title-content::before {
  content: "🧭";
}
.nav-file > .nav-file-title[data-path$=".excalidraw.md"] > .nav-file-title-content::before {
  content: "🖌";
}
/** -------- 用户自定义图标 -------- */
`
  }
  rules.sort((a, b) => a.path.localeCompare(b.path)).forEach(({emoji, path})=>{
    path = path.replace(/\\/g, '/')
    const preMark = fuzzy_match.checked ? `$` : ''
    const selector = /\.[a-zA-Z0-9]+$/.test(path) ? `.nav-file > .nav-file-title[data-path${preMark}="${path}"] > .nav-file-title-content::before` : `.nav-folder > .nav-folder-title[data-path${preMark}="${path}"] > .nav-folder-title-content::before`
    code += `
${selector} {
  content: "${emoji}";
}`
  })
  rule_output.innerHTML = `${code}`
}

default_icon_switch.addEventListener('change', generateSnippet);
rule_input.addEventListener('input', generateSnippet);