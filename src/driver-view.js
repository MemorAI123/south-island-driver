// Vehicle coordinates in metres. The driver, glass and mirror cameras share
// their mounting points. Looking at glass only rotates the normal cockpit view.
export const mirrorMounts={
  rear:{side:0,x:.119,y:1.493,z:-.598,w:.264,h:.069,fov:19,turn:.22},
  wing:{side:1,x:1.041,y:1.051,z:-.588,w:.193,h:.112,fov:33,turn:-.52},
  leftWing:{side:-1,x:-1.046,y:1.04,z:-.61,w:.196,h:.105,fov:35,turn:.65}
}

export const eyeX=yaw=>.385+.053*Math.sin(yaw)
export const eyeY=(seat=0)=>1.246+seat*.029
export const eyeZ=.2
export const restPitch=(seat=0)=>-.094+seat*.011
export function mirrorPose(side,seat=0){
  const m=side<0?mirrorMounts.leftWing:side>0?mirrorMounts.wing:mirrorMounts.rear
  const depth=eyeZ-m.z
  let yaw=Math.atan2(m.x-eyeX(0),depth)
  // The driver's eye translates slightly as the head turns.
  yaw=Math.atan2(m.x-eyeX(yaw),depth)
  const pitch=Math.atan2(m.y-eyeY(seat),Math.hypot(m.x-eyeX(yaw),depth))
  // Place the interior glass above centre to keep the road visible underneath.
  return {yaw,pitchOffset:pitch-restPitch(seat)+(side ? .045 : -.18)}
}
