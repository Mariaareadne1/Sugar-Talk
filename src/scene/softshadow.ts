import { ShaderChunk } from 'three'

/**
 * Shadows from a window rather than a point: sharp where a sprinkle touches the
 * frosting, wide and soft under the stand. Looks up what blocks the light first,
 * then blurs by how far away that is (percentage-closer soft shadows).
 */
export function softShadows(o: { width: number; depth: number; light: number; search: number; taps: number }) {
  const chunk = ShaderChunk.shadowmap_pars_fragment
  const start = chunk.lastIndexOf('float getShadow( sampler2D ') // the plain one comes last
  if (start < 0) return
  const open = chunk.indexOf('{', start)
  let depth = 0, end = open
  for (; end < chunk.length; end++) {
    if (chunk[end] === '{') depth++
    else if (chunk[end] === '}' && --depth === 0) break
  }
  const f = (n: number) => n.toFixed(5)
  const spread = o.light / o.width
  const soft = /* glsl */ `
    vec2 windowDisk( int i, int n, float phi ) {
      float r = sqrt( ( float( i ) + 0.5 ) / float( n ) );
      float a = float( i ) * 2.399963 + phi;
      return vec2( cos( a ), sin( a ) ) * r;
    }
    float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
      vec3 c = shadowCoord.xyz / shadowCoord.w;
      c.z += shadowBias;
      if ( c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0 ) return 1.0;
      float phi = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
      float sum = 0.0, count = 0.0;
      float reach = ${f(spread * 1.1)};
      for ( int i = 0; i < ${o.search}; i ++ ) {
        vec2 d = windowDisk( i, ${o.search}, phi ) * reach;
        float z = textureLod( shadowMap, c.xy + d, 0.0 ).r;
        // The slack grows with distance so a slope does not shade itself.
        if ( z < c.z - length( d ) * ${f(o.width / o.depth * 0.75)} ) { sum += z; count += 1.0; }
      }
      // Small things close by can slip between the taps, so always look straight along the light too.
      float direct = textureLod( shadowMap, c.xy, 0.0 ).r;
      if ( direct < c.z ) { sum += direct * 2.0; count += 2.0; }
      if ( count == 0.0 ) return 1.0;
      float gap = ( c.z - sum / count ) * ${f(o.depth)};
      float blur = clamp( gap * ${f(spread)}, 1.4 / shadowMapSize.x, reach );
      float lit = 0.0;
      for ( int i = 0; i < ${o.taps}; i ++ ) {
        vec2 d = windowDisk( i, ${o.taps}, phi ) * blur;
        lit += step( c.z - length( d ) * ${f(o.width / o.depth * 0.75)}, textureLod( shadowMap, c.xy + d, 0.0 ).r );
      }
      return mix( 1.0, lit / float( ${o.taps} ), shadowIntensity );
    }`
  ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, start) + soft + chunk.slice(end + 1)
}
