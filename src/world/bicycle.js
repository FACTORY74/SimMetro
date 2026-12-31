// Bicycle model coordinates are +X forward, -Z rider's right.
export const cycle={
 saddleX:-.213,saddleY:.955,hipY:1.057,lean:.555,
 barX:.433,barY:1.024,grip:.223,
 axleX:-.087,axleY:.308,crank:.15,pedalWidth:.148,pedalTop:.0155,
 wheelRadius:.347,development:5.1
};
export function pedalPosition(sign,phase){
 return {x:cycle.axleX+sign*cycle.crank*Math.cos(phase),
  y:cycle.axleY-sign*cycle.crank*Math.sin(phase),z:-sign*cycle.pedalWidth};
}
