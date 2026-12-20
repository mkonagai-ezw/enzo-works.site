// Keys traced from the two six-panel ENZO WORKS acting sheets. Angles are in
// degrees relative to the parent bone. Scroll positions and wave seconds are
// independent: the lift is reversible, the greeting has its own timing.
// Solve the clamped cubic spline once per track. Neighbouring segments share
// velocity and acceleration, including when a limb changes direction.
function track(keys) {
    const last=keys.length-1, span=i=>keys[i+1][0]-keys[i][0];
    const curvature=keys.map(()=>[]), upper=[];
    for(let i=0;i<=last;i++) {
        const a=i ? span(i-1) : 0, b=i<last ? span(i) : 0;
        const pivot=2*(a+b)-a*(upper[i-1]||0);
        upper[i]=b/pivot;
        for(let j=1;j<keys[i].length;j++) {
            const before=a ? (keys[i][j]-keys[i-1][j])/a : 0;
            const after=b ? (keys[i+1][j]-keys[i][j])/b : 0;
            curvature[i][j]=(6*(after-before)-(a ? a*curvature[i-1][j] : 0))/pivot;
        }
    }
    for(let i=last-1;i>=0;i--) {
        for(let j=1;j<keys[i].length;j++) curvature[i][j]-=upper[i]*curvature[i+1][j];
    }
    return t=>{
        if(t<=keys[0][0]) return keys[0].slice(1);
        if(t>=keys[last][0]) return keys[last].slice(1);
        const i=keys.findIndex(row=>row[0]>=t)-1, h=span(i);
        const b=(t-keys[i][0])/h, a=1-b, values=[];
        for(let j=1;j<keys[i].length;j++) {
            values.push(a*keys[i][j]+b*keys[i+1][j]+h*h/6*
                ((a*a*a-a)*curvature[i][j]+(b*b*b-b)*curvature[i+1][j]));
        }
        return values;
    };
}

// Upper arm depth and drop, elbow depth and flexion, wrist deviation,
// palm roll toward viewer, finger extension, head tilt.
const greeting=[
    [0,   15, 44, 26, -65,   0,  0, .38,  0], // 01 offer
    [.24, 36, 68, 31,-135,  19,.38, .08, -3], // 02 scoop toward collar
    [.49, 22, 36, 17,-112, -11,  1, .97,  3], // 03 unfold
    [.78, 13, 16, 11,-109,  13,  1,   1, 10], // 04 lean inward
    [1.1, 21, 48, 17, -99, -13,  1, .92,  2], // 05 swing out
    [1.4, 17, 25, 13,-111,  12,  1, .95,  6],
    [1.66,20, 43, 17,-103, -11,.99, .79,  2],
    [1.96,24, 56, 26, -81,  -6,.38, .28,  0], // 06 soften and release
    [2.3, 15, 44, 26, -65,   0,  0, .38,  0]
];
export const greetingPose=track(greeting);

// Pitch travels down the chain: chest over the hips, pelvis pitching
// forward, then the heels coming up behind. A seated start has no floor
// push. Both starts meet in the same glide before the turn for landing.
// Yaw/pitch of pelvis, chest pitch/twist, neck pitch/yaw, smile, then
// thigh/knee/ankle pitch of each leg, relative to the parent in degrees.
const cruise=[
    [.31, -97,53, 12,  5,-45, 17,.86,   4,34,19, -48,75,19],
    [.42,-118,61,  8,  5,-51, 15,.69,   6,25,19, -41,57,19],
    // Flare early. The hips roll under the ribs while the chest is
    // still leaning into the flight. Keep the head level through the arc.
    [.50,-115,53,  8, 10,-45, 23,.60,   1,33,21, -38,55,21],
    [.58, -96,34, 10, 15,-32, 34,.72, -10,46,21, -39,62,21],
    [.67, -68,11, 12, 18,-18, 33,.89, -21,51,17, -35,64,19],
    [.75, -44,-3, 12, 14, -8, 24,.63, -18,37,11, -22,46,16],
    [.83, -24,-5, 10,  6, -4, 15,.46,  -8,13, 3,  -9,23,10],
    [.91, -14, 0,  4,  1, -3, 10,.55,  -3, 6,-3,  -5, 9, 1],
    [1,   -14, 0,  2,  0, -2, 10,.42,  -3, 6,-3,  -3, 6,-3]
];
// Support leg in the sagittal plane. Thigh pitch is relative to vertical,
// so the heel can pass the pelvis independently of the torso's rotation.
// The knee leads the swing and the toe rolls up just before touchdown.
export const landingLeg=track([
    // progress, thigh, knee flexion, ankle
    [.49, 36,49, 20],
    [.56,  1,62, 20],
    [.63,-33,56, 16],
    [.70,-44,32,  7],
    [.75,-33,19,  4],
    [.81,-15,15, -1],
    [.86, -6,12, -6]
]);
const seatedLift=track([
    [0,  -17, 0,-5, 0,  1,11,.12, -71,81, 6, -84,62, 2],
    [.06,-24, 2,10,-2,-11,12,.23, -76,86, 9, -83,80,10],
    [.11,-39, 8,23,-3,-26,14,.43, -76,97,13, -77,98,15],
    [.16,-55,20,23, 2,-33,17,.65, -55,85,20, -68,99,20],
    [.23,-74,37,17, 6,-38,19,.85, -17,56,21, -58,95,21],
    ...cruise
]);
const standingLift=track([
    [0,  -13, 0, 0, 0,  0,11,.45, -4, 8,-4, -4, 8,-4],
    [.10,-33, 6,18, 0,-17,13,.52,-14,28,-8,-14,28,-8],
    [.17,-52,22,21, 3,-32,14,.62,-17,26, 7,-28,39, 7],
    [.23,-72,39,16, 5,-38,17,.78, -5,23,20,-37,58,17],
    ...cruise
]);
// Upper arm depth/drop, elbow depth/bend, forearm roll and wrist.
const reach=[
    [.30, 34,-43,-12, 7,-20, 7,  44,-16,16,-12,-29, 6],
    [.43, 18,-29,-11, 8,-32, 6,  24,-48, 9,-15,-43, 3],
    [.54,  3,-17,-10,10,-42, 3,  11,-39,10,-16,-49, 5],
    [.65,-14,-17,-13,11,-58, 4,  -6, -8,15,-21,-49, 7],
    [.76,-18,-31,-24,18,-67,10,   6, 26,21,-29,-68, 0],
    [.86,-12,-49,-21,19,-42, 6,  14, 43,26,-26,-72,-6],
    [1,  -12,-61,-20,17,-27, 5,  13, 50,23,-30,-72, 0]
];
const seatedArms=track([
    [0,    5,-69, -3, 8,  0,60, 15,44,26,-65,-146,  0],
    [.10,-12,-71,-24,-6,  0,65, 20,66,32, -3, -16,-48],
    [.17,  9,-64,-18, 5, -9,32, 15,53,19,-10, -13,-19],
    [.23, 31,-55,-10, 9,-15,13, 31,25,20,-15, -23, -2],
    ...reach
]);
const standingArms=track([
    [0,  -14,-67,-16,15,-20,4, 12,67,15,-18,-32,-4],
    [.14, 24,-62,-19,13,-16,7,-21,52,16,-16,-28,-6],
    [.22, 35,-56,-17,10,-14,8, 12,24,19,-16,-23,-5],
    ...reach
]);
export function launchPose(progress,seated,side) {
    const body=(seated?seatedLift:standingLift)(progress);
    const arms=(seated?seatedArms:standingArms)(progress);
    if(side>0) {
        for(const i of [0,3,5]) body[i]*=-1;
        body.splice(7,6,...body.slice(10),...body.slice(7,10));
        arms.push(...arms.splice(0,6));
        for(let i=0;i<arms.length;i++) if(i%6!==4) arms[i]*=-1;
    }
    return {body,arms};
}

// A suspended three-quarter turn. The chest and gaze come back towards
// the visitor. One knee floats up while the opposite toe trails the hips.
export function hoverPose(time,side) {
    const {sin}=Math;
    const phase=time*2.28, rise=sin(phase), drift=sin(time*1.54);
    const lift=sin(phase-.83), trail=sin(phase-1.32);
    const bent=[-49+8*lift,71-7*trail,17+5*sin(phase-1.8)];
    const loose=[-9-5*lift,37+8*trail,23+3*drift];
    const open=[-16+6*drift,-39+9*lift,-20,23+6*trail,-72,8+5*trail];
    const low=[10-4*drift,-61-6*lift,-17,14-5*trail,-21,-3+6*trail];
    const mirror=side>0;
    return {
        body:[side*(51+5*drift),3-3*rise,3+2*lift,-side*18,-5+2*trail,-side*(29+4*drift),
            .32+.1*rise,...(mirror?bent:loose),...(mirror?loose:bent)],
        // Forearm roll keeps the same sign when mirroring the gesture.
        arms:[...(mirror?open:low),...(mirror?low:open).map((angle,i)=>i===4?angle:-angle)]
    };
}

// Balance: support ankle, planted X, pelvis roll, rib cage roll, head tilt,
// left/right leg splay. Feet: toe-out and bank for each shoe. Hands:
// finger extension and spread per hand, left then right.
export const stances={
    about:{
        body:[-8,0,2,-9,0,-8,1, -14,27,-13, -5,9,1],
        arms:[-40,-38,-48,-145,54,-20, 25,22,12,-11,-148,-15],
        balance:[14,.174,5,-22,29,-5,-26],
        hipX:.101,
        footSpacing:.306,
        feet:[3,-27,0,0],
        hands:[.95,.85,.97,-.81]
    },
    services:{
        body:[3,0,0,6,-2,16,1, -4,9,-5, -7,12,-6],
        arms:[-59,1,-3,71,-53,-23, 2,10,32,123,52,-1],
        balance:[17,-.25,0,3,11,24,-25],
        hipX:.017,
        footSpacing:.538,
        feet:[23,-3,0,0],
        hands:[0,0,.68,1.03]
    },
    gallery:{
        body:[-64,0,44,3,-38,41,1, -4,108,-25, -15,9,6],
        arms:[34,-83,7,-44,-91,-9, -31,91,-3,34,48,14],
        balance:[17,-.118,2,2,-8,5,-7],
        hipX:-.016,
        feet:[15,28,0,0],
        hands:[0,0,0,0]
    },
    contact:{
        body:[-8,0,-1,-6,1,-1,1, 6,18,31, -6,12,-6],
        arms:[6,-52,5,-8,58,33, 56,46,34,-108,-97,-6],
        balance:[17,-.096,3,-15,25,22,1],
        hipX:-.076,
        feet:[11,11,22,0],
        hands:[.92,1.45,1,1.35]
    }
};
