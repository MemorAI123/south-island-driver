// Accumulate simulated seconds, never wall time or rounded display values.
// Tolerance only compensates for adding 270 consecutive 90 Hz intervals.
export const requiredSeconds=3
export const complete=elapsed=>elapsed+1e-9>=requiredSeconds
export const signalled=(car,side,now)=>car.signal===side&&complete(now-car.turnTime)
// The car can cross a line between two physics ticks. A driver who had
// 2.999 s at the line must not get the remainder of that tick for free.
export function crossingTime(now,dt,from,to,line){
  return to>from?now-dt*Math.max(0,Math.min(1,(to-line)/(to-from))):now
}
export function elapsedLabel(seconds){
  return (Math.floor(Math.max(0,seconds)*10+1e-8)/10).toFixed(1)
}
export function timerLabel(seconds){
  return (complete(seconds)?'3.0':elapsedLabel(seconds))+' / 3 秒'
}

// Timers show only actions already started. Never disclose an upcoming
// manoeuvre, right of way, or a suggestion to proceed.
export function activeTimers(sim){
  const result=[],c=sim.car
  if(c.signal)result.push([c.signal===1?'右灯':'左灯',Math.max(0,sim.time-c.turnTime)])
  const stop=Object.values(sim.junctionState).find(j=>j.paused&&!j.passed)
  if(stop)result.push(['STOP',stop.waited])
  return result
}
