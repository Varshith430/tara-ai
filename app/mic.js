// takes the sound of the microphone in small pieces and gives it to main.js
registerProcessor("mic",class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2400);this.n=0}process(i){const x=i[0][0];if(x)for(let k=0;k<x.length;k++){this.b[this.n++]=x[k];if(this.n===2400){this.port.postMessage([this.b,currentTime]);this.b=new Float32Array(2400);this.n=0}}return true}});
