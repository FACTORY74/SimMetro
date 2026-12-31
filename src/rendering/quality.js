export const profiles={
 low:{shadow:1024,span:72,ratio:1,grass:.065,ao:0},
 medium:{shadow:1536,span:92,ratio:1.25,grass:.11,ao:0},
 high:{shadow:2048,span:112,ratio:1.5,grass:.19,ao:8},
 ultra:{shadow:4096,span:160,ratio:2,grass:.32,ao:16}
};
export function resolveQuality(value,mobile){
 return Object.hasOwn(profiles,value)?value:mobile?'low':'high';
}
const selector=globalThis.document?.getElementById?.('graphics');
export const quality=resolveQuality(selector?.value,globalThis.matchMedia?.('(pointer: coarse)')?.matches);
export const profile=profiles[quality];

export function wetnessAfter(wet,rain,dt){
 return wet+(rain-wet)*(1-Math.exp(-dt/(rain>wet?4:52)));
}
