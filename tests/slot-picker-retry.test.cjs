// Run from an authorized isolated Tutor root with its existing TypeScript.
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {createRequire} = require('node:module')
const ts = createRequire(process.cwd()+'/package.json')('typescript')
const source = readFileSync('features/storefront/components/SlotPicker.tsx','utf8')
const js = ts.transpileModule(source,{fileName:'SlotPicker.tsx',compilerOptions:{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX
}}).outputText
const day='2030-02-01', time=day+'T12:00:00Z'
const element=(type,props)=>({type,props})
async function scenario(failDays) {
  let i,dirty,tree,selected=null
  const cells=[], pending=[], days=[], slots=[]
  const hooks={
    useState(initial){
      const k=i++
      if (!(k in cells)) cells[k]=initial
      return [cells[k],v=>{
        const next=typeof v==='function'?v(cells[k]):v
        if (!Object.is(next,cells[k])) {cells[k]=next;dirty=true}
      }]
    },
    useMemo:f=>f(),
    useEffect(fn,deps){
      const k=i++,old=cells[k]
      if (!old || deps.some((v,j)=>v!==old.deps[j])) pending.push(()=>{
        old?.cleanup?.()
        cells[k]={deps,cleanup:fn()}
      })
    }
  }
  const modules={
    react:hooks,'react/jsx-runtime':{jsx:element,jsxs:element},
    'lucide-react':{},'./ui':{cx:()=>''},
    '../lib/format':{dateKey:()=>day,addDaysKey:(s,n)=>new Date(Date.parse(s)+86400000*n).toISOString().slice(0,10),
      dayLabel:()=>({}),fmtTime:s=>s,zoneName:()=> 'UTC'},
    '../lib/data/public':{
      async loadOpenDays(args){
        days.push(args)
        if(failDays && days.length===1) throw Error('offline')
        return {success:true,data:{days:[day]}}
      },
      async loadSlots(args){
        slots.push(args)
        if(!failDays && slots.length===1) throw Error('offline')
        return {success:true,data:{slots:[time]}}
      }
    }
  }
  const api={}
  new Function('exports','require',js)(api,name=>{
    assert.ok(Object.hasOwn(modules,name),name)
    return modules[name]
  })
  async function settle(){
    for(let pass=0;pass<12;pass++){
      dirty=false;i=0
      tree=api.SlotPicker({slug:'fixture',sessionTypeId:'lesson',timezone:'UTC',maxAdvanceDays:7,
        value:selected,onChange:v=>{selected=v},excludeSessionId:'existing',token:'fixture'})
      pending.splice(0).forEach(f=>f())
      await new Promise(resolve=>setImmediate(resolve))
      if(!dirty)return
    }
    assert.fail('render loop')
  }
  function buttons(node){
    if(Array.isArray(node))return node.flatMap(buttons)
    if(node?.type==='button')return [node.props]
    return node?.props?buttons(node.props.children):[]
  }
  await settle()
  const label=failDays?'Retry open days':'Retry times'
  const retry=buttons(tree).find(b=>b.children===label)
  assert.ok(retry,label)
  assert.equal(retry.type,'button')
  retry.onClick()
  await settle()
  assert.equal(selected,null)
  assert.equal(days.length,failDays?2:1)
  assert.equal(slots.length,failDays?1:2)
  const requests=failDays?days:slots
  assert.deepEqual(requests[0],requests[1])
  assert.ok(!buttons(tree).some(b=>b.children===label))
  buttons(tree).find(b=>b.children===time).onClick()
  assert.equal(selected,time)
}
require('node:test')('retry same window',()=>scenario(true))
require('node:test')('retry only open day',()=>scenario(false))
