/**
 * 文件树中隐藏某些项目的样式片段
 * @author: 稻米鼠
 * @description: 生成用来隐藏文件树中某些项目的样式片段
 * @created: 2024-08-13
 * @updated: 2024-08-13
 * @version: 0.0.1
 */
const root = document.getElementById('File_Tree_Hide_Some_Items_generator');
root.innerHTML = `
<div class="rule_input_area">
  <label for="rule_input">隐藏规则：</label><br>
  <textarea id="rule_input" placeholder="规则书写方法见上方说明..."></textarea>
</div>
<pre id="rule_output_area" class="hljs-code-block">
<code class="hljs css" lang="css">
</code></pre>
<style>
#rule_input {
  box-sizing: border-box;
  width: 100%;
  min-height: 9rem;
  padding: 1rem;
}
</style>
`

const rule_input = root.querySelector('#rule_input');
const rule_output = root.querySelector('#rule_output_area > code');

const generateSnippet = () => {
  const ruleSrc = rule_input.value
  /** 储存用户定义的规则 */
  const rules = []
  ruleSrc.split('\n').forEach(line => {
    let match = line.match(/^\s*[-\*]\s+(\^?)(.+?)(\$?)$/)
    if(match){
      rules.push({
        path: match[2].replace(/\\/g, '/'),
        type: match[1] ? 'start' : ( match[3] ? 'end' : 'all' ),  // 匹配方式
      })
      return
    }
  })
  let code = `/**
 * 文件树项目隐藏 CSS Snippet
 * @ToolPage: https://zji.me/27b0a614-6bd9-4aaa-8615-d75e6fdf2d63
 * @author: 稻米鼠
 * @generated: ${new Date().toLocaleDateString('zh-CN', {year: 'numeric', month: '2-digit', day: '2-digit',}).replace(/\//g, '-')}
 */
`
  const selectors = []
  rules.sort((a, b) => a.path.localeCompare(b.path)).forEach(({path, type})=>{
    const preMark = type==='start' ? '^' : (type==='end' ? `$` : '')
    const selector = /\.[a-zA-Z0-9]+$/.test(path)
      ? `.nav-file > .nav-file-title[data-path${preMark}="${path}"]`
      : `.nav-folder > .nav-folder-title[data-path${preMark}="${path}"]`
    selectors.push(selector)
  })
  code += selectors.join(',\n') + ' {\n  display: none;\n}'

  rule_output.innerHTML = `${code}`
}

rule_input.addEventListener('input', generateSnippet);