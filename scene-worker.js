import {makeScene} from './scene.js'
let model,canvas
onmessage=({data})=>{
 if(!canvas){
  canvas=new OffscreenCanvas(1400,1400)
  model=makeScene(canvas,{staticFrame:true})
  model.resize(1400,1400)
 }
 model.draw({...data,cx:700,cy:700,scale:1400/data.size})
 const image=canvas.transferToImageBitmap()
 postMessage({image,...data},[image])
}
