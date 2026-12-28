import { SUN } from './track';
const V = `#version 300 es
precision highp float;`;
const F = `#version 300 es
precision mediump float; precision highp int; out vec4 o; const vec3 SUN=vec3(${SUN.map((x) => x.toFixed(4))});
// Irradiance of Poly Haven's studio_small_09, as spherical harmonics from Filament's cmgen.
vec3 sky(vec3 n){return max(vec3(0),vec3(.875,.853,.855)+vec3(.082,.082,.088)*n.y+vec3(.216,.242,.264)*n.z+vec3(.106,.106,.1)*n.x+vec3(.146,.16,.176)*n.y*n.z);}
vec3 show(vec3 c){return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
const shaders = {
  wood: [`${V} layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 d; uniform mat4 M; out highp vec3 w; out vec3 N; out highp vec4 D; void main(){w=p;N=n;D=d;gl_Position=M*vec4(p,1);}`,
    `${F} in highp vec3 w; in vec3 N; in highp vec4 D; uniform sampler2D T; uniform vec4 B[6]; uniform highp vec3 E;
    void main(){ vec3 n=normalize(N), v=normalize(E-w); vec3 a;
      vec3 t=texture(T,vec2(D.x*.17,D.y*.42+.3)).rgb; t*=t;
      if(D.z<.5) a=t*vec3(1.,.9,.74);
      else if(D.z<1.5){ float y=-D.y*21.4, e=fwidth(y), k=abs(fract(y)-.5), ply=smoothstep(-.5,.5,sin(y*3.14159)/max(.25,e*2.)); vec3 q=texture(T,vec2(D.x*.9,D.y*2.)).rgb; q*=q; a=q*mix(vec3(.62,.44,.27),vec3(1.,.84,.62),ply); a*=mix(.62,1.,smoothstep(0.,.13+e,.5-k)*(1.-clamp(e,0.,1.))+clamp(e,0.,1.)*.8); }
      else a=vec3(.022,.021,.026);
      float sun=1., amb=1.;
      for(int i=0;i<6;i++){ if(B[i].w<=0.) continue; highp vec3 m=B[i].xyz-w; float r=B[i].w; amb*=1.-.7*smoothstep(r*2.1,r*.9,length(m)); float along=dot(m,SUN); vec3 off=m-SUN*along; sun*=1.-smoothstep(r*1.12,r*.8,length(off))*step(0.,along); }
      float nl=max(0.,dot(n,SUN)), s=mix(.8,1.,D.w); vec3 h=normalize(v+SUN);
      vec3 bounce=vec3(.03,.06,.17)*max(0.,-n.z*.6+.4);
      vec3 c=a*(sky(n)*.62*D.w*amb+bounce+vec3(1.,.95,.87)*nl*.86*sun*s); c+=vec3(1,.96,.9)*pow(max(0.,dot(n,h)),46.)*.09*sun*nl*D.w;
      o=vec4(show(c),1); }`],
  prop: [`${V} layout(location=0) in vec3 p; layout(location=1) in vec2 u; uniform mat4 M; uniform vec3 at; out vec2 U; out highp vec3 w; void main(){vec3 q=p*4.095875+at;w=q;U=u;gl_Position=M*vec4(q,1);}`,
    `${F} in vec2 U; in highp vec3 w; uniform sampler2D T; uniform vec4 B[6]; void main(){ vec3 c=texture(T,U).rgb; float k=1.; for(int i=0;i<6;i++){ if(B[i].w<=0.) continue; float r=B[i].w; highp vec3 m=B[i].xyz-w; k*=1.-.45*smoothstep(r*2.1,r*.9,length(m)); float al=dot(m,SUN); k*=1.-.3*smoothstep(r*1.3,r*.7,length(m-SUN*al))*step(0.,al); } o=vec4(c*k,1); }`],
  ball: [`${V} layout(location=0) in vec3 p; uniform mat4 M; uniform mat3 O; uniform vec4 C; out vec3 N; out vec3 q; out highp vec3 w; void main(){q=p;N=O*p;w=C.xyz+N*C.w;gl_Position=M*vec4(w,1);}`,
    `${F} in vec3 N; in vec3 q; in highp vec3 w; uniform sampler2D T; uniform highp vec3 E; uniform vec3 A; uniform vec3 K; uniform float dim;
    vec2 oct(vec3 d){ d/=abs(d.x)+abs(d.y)+abs(d.z); vec2 e=d.xz; if(d.y<0.) e=(1.-abs(e.yx))*vec2(e.x<0.?-1.:1.,e.y<0.?-1.:1.); return e*.5+.5; }
    void main(){ vec3 n=normalize(N), v=normalize(E-w), r=reflect(-v,n);
      float b=q.x+.34*sin(q.y*2.6+.6)+.12*sin(q.z*5.); float e=fwidth(b); float k=smoothstep(.2+e,.2-e,abs(b))+smoothstep(.07+e,.07-e,abs(b-.42));
      vec3 a=mix(A,K,clamp(k,0.,1.)); float up=n.y*.5+.5;
      vec3 c=a*(sky(n)*mix(.3,.78,up)+vec3(.2,.13,.06)*(1.-up)+vec3(1.,.95,.87)*max(0.,dot(n,SUN))*.72);
      float f=.04+.96*pow(1.-max(0.,dot(n,v)),5.); vec3 env=texture(T,oct(r)).rgb; env*=env; // clear coat, after Filament's material model
      c=c*(1.-f)+env*f*mix(.35,1.5,r.y*.5+.5); c+=pow(max(0.,dot(r,SUN)),420.)*1.6+pow(max(0.,dot(r,SUN)),40.)*.1; o=vec4(show(c*dim),1); }`],
  shade: [`${V} layout(location=0) in vec3 p; layout(location=1) in vec2 d; uniform mat4 M; out vec2 D; void main(){D=d;gl_Position=M*vec4(p,1);}`, `${F} in vec2 D; void main(){float k=D.x*D.x*(3.-2.*D.x);o=vec4(0,0,0,k*D.y);}`],
} as const;
export type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
export type Programs = Record<keyof typeof shaders, Prog>;
export async function programs(gl: WebGL2RenderingContext): Promise<Programs> {
  const par = gl.getExtension('KHR_parallel_shader_compile'), made = Object.entries(shaders).map(([k, [v, f]]) => {
    const p = gl.createProgram()!; for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); return [k, p] as const;
  });
  if (par) for (let i = 0; i < 400 && made.some(([, p]) => !gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR)); i++) await new Promise((r) => setTimeout(r, 16));
  return Object.fromEntries(made.map(([k, p]) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(k + ': ' + gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s)).join('\n'));
    const u: Prog['u'] = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i)!.name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); } return [k, { p, u }];
  })) as Programs;
}
export async function texture(gl: WebGL2RenderingContext, url: string, repeat: boolean) {
  const b = await createImageBitmap(await (await fetch(url)).blob()), t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an && repeat) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t;
}
