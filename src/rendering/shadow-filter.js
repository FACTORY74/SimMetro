export function receiverPlaneShadows(source){
 if(!source.includes('float getShadow(')||!source.includes('shadowCoord.z += shadowBias;')||
  !/texture2DCompare\( shadowMap, [^\n]+?, shadowCoord\.z \)/.test(source)){
  throw Error('Unsupported Three.js shadow shader: receiver-plane filtering could not be installed.');
 }
 // Compare each PCF tap with the receiver plane at that texel, not the centre depth.
 return source.replace('float getShadow(',`
  float receiverPlaneCompare(sampler2D map,vec2 uv,vec3 coord,vec2 gradient,vec2 size){
   vec2 centre=(floor(uv*size)+0.5)/size;
   return texture2DCompare(map,uv,coord.z+dot(centre-coord.xy,gradient));
  }
  float getShadow(`)
 .replace('shadowCoord.z += shadowBias;',`shadowCoord.z += shadowBias;
  vec3 sx=dFdx(shadowCoord.xyz),sy=dFdy(shadowCoord.xyz);
  float determinant=sx.x*sy.y-sx.y*sy.x;
  vec2 shadowGradient=abs(determinant)>1e-16?
   vec2(sy.y*sx.z-sx.y*sy.z,sx.x*sy.z-sy.x*sx.z)/determinant:vec2(0.0);`)
 .replace(/texture2DCompare\( shadowMap, ([^\n]+?), shadowCoord\.z \)/g,
  'receiverPlaneCompare( shadowMap, $1, shadowCoord.xyz, shadowGradient, shadowMapSize )');
}
