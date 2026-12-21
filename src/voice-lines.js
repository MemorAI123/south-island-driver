// Examiner directions are the only automatic speech on the road.
// Parking aid requests are spoken only while that aid is in use.
export const directions={
  depart:['When it is safe, pull away from the kerb and drive straight ahead.','确认安全后从路边起步，沿主路直行'],
  proceed:['Continue straight ahead.','沿当前道路继续直行'],
  left:['At the next intersection, turn left.','下个路口左转'],
  right:['At the next intersection, turn right.','下个路口右转'],
  parallel:['Please reverse park behind the red car. Then rejoin the traffic when it is safe.','在红车后倒车侧方停车，然后驶回主路'],
  manual:['Please reverse park behind the red car and apply the parking brake.','在红车后倒车侧方停车，完成后按空格驻车'],
  parked:['Parked. Release the assist button.','已停稳，松开泊车辅助按钮'],
  resume:['When it is safe, pull out and continue along this road.','确认安全后从车位驶出，沿主路继续行驶'],
  twoLanes:['There are two lanes ahead. Use the left lane.','前方双车道，请先走左车道'],
  change:['When it is safe, change to the right lane.','条件合适时换到右侧同向车道'],
  first:['At the roundabout, take the first exit.','前方环岛走第 1 出口'],
  second:['At the roundabout, take the second exit.','前方环岛走第 2 出口'],
  third:['At the roundabout, take the third exit.','前方环岛走第 3 出口'],
  uturn:['When it is safe, make a U-turn at the gap in the median.','在前方分隔带开口处，确认安全后掉头'],
  finish:['Continue straight ahead to the end of the route.','沿主路直行到终点']
}

export const aidLines={
  brake:'Release the brake and the assist button. Press again when ready.',
  release:'Release the assist button before trying again.',
  adjust:'Please adjust your position first.',
  leftSignal:'Signal left.',
  rightSignal:'Signal right and check for traffic.',
  wait:'Wait for the traffic to pass.',
  parkMirror:'Check your rear-view mirror or your left mirror.',
  moveMirror:'Check your rear-view mirror or your right mirror.',
  shoulder:'Check your right blind spot.',
  forward:'Look ahead again.',
  behind:'Look behind you before reversing.',
  move:'When safe, hold the assist button to pull away.',
  assist:'Hold the assist button to continue.'
}

export const voiceText=Object.freeze({
  ...Object.fromEntries(Object.entries(directions).map(([id,pair])=>[id,pair[0]])),
  ...aidLines
})
