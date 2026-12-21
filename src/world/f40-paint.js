// Seed 1 keeps the original finish. Recesses and panel lines have a
// matching darker tone, independent of the red seats and instruments.
export const f40Paints=[
 {name:'Racing red',paint:0xe51e17,shade:0x971712},
 {name:'Modena yellow',paint:0xffc400,shade:0x986000},
 {name:'White',paint:0xf5f4ed,shade:0x90928d},
 {name:'Midnight blue',paint:0x12345b,shade:0x07192f},
 {name:'Black',paint:0x151719,shade:0x030405},
 {name:'Silver',paint:0xb9c1c5,shade:0x626c72},
 {name:'Racing green',paint:0x105342,shade:0x06271d},
 {name:'Graphite',paint:0x535b60,shade:0x22292c}
];

export function f40Paint(seed=1){
 const n=f40Paints.length;
 return f40Paints[((Math.trunc(seed)-1)%n+n)%n];
}
