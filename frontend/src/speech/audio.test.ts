// @vitest-environment jsdom
import {test,expect,vi} from 'vitest'
import {capture} from './audio'
test.each(['device','service'])('closes the audio stream when %s disconnects',async(reason)=>{
 const track={onended:()=>{},stop:vi.fn()}
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}})
 class Audio{resume=vi.fn();close=async()=>{};audioWorklet={addModule:vi.fn()};createMediaStreamSource=()=>({connect:vi.fn(),disconnect:vi.fn()})}
 class Node{port={};connect=vi.fn();disconnect=vi.fn()}
 class Socket{static latest:Socket;constructor(){Socket.latest=this};onclose=()=>{};close=vi.fn()}
 vi.stubGlobal('AudioContext',Audio);vi.stubGlobal('AudioWorkletNode',Node);vi.stubGlobal('WebSocket',Socket)
 const failed=vi.fn()
 await capture({engine:'local'},{failed,audio:vi.fn(),transcript:vi.fn()},new AbortController().signal)
 if(reason==='device')track.onended();else Socket.latest.onclose()
 expect(failed).toHaveBeenCalledOnce()
 expect(track.stop).toHaveBeenCalledOnce()
 vi.unstubAllGlobals()
})
