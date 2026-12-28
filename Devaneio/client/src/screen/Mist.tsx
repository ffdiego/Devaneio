import { useEffect, useRef } from 'react';
import type { Phase } from '../shared/protocol';

type Mood = { low: [number, number, number]; high: [number, number, number]; drift: number };

/** Cor da névoa em cada momento: petróleo na sala, violeta no sonho, brasa na revelação. */
const moods: Record<Phase, Mood> = {
  Lobby: { low: [.02, .09, .11], high: [.12, .36, .35], drift: .5 },
  Clue: { low: [.04, .05, .13], high: [.3, .24, .5], drift: .35 },
  Disguise: { low: [.02, .08, .11], high: [.13, .33, .4], drift: .7 },
  Vote: { low: [.02, .07, .08], high: [.1, .29, .27], drift: .4 },
  Reveal: { low: [.06, .04, .05], high: [.42, .2, .15], drift: .9 },
  Scores: { low: [.03, .08, .1], high: [.25, .33, .28], drift: .5 },
  Finished: { low: [.08, .05, .05], high: [.55, .37, .16], drift: .7 },
};

const vertex = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const fragment = `precision mediump float;
uniform vec2 size;uniform float time;uniform float flow;uniform vec3 low;uniform vec3 high;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fog(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
float stars(vec2 p,float n){vec2 g=floor(p*n),f=fract(p*n)-.5;float h=hash(g);if(h<.93)return 0.;
  vec2 o=(vec2(hash(g+3.1),hash(g+7.7))-.5)*.7;return smoothstep(.09,0.,length(f-o))*(.45+.55*sin(time*(.5+h*2.)+h*90.));}
void main(){vec2 uv=(gl_FragCoord.xy-.5*size)/size.y;
  vec2 q=vec2(fog(uv*1.7+flow*.05),fog(uv*1.7-flow*.04+4.));
  float f=fog(uv*2.1+q*1.8+vec2(flow*.03,-flow*.02));
  vec3 c=mix(low,high,smoothstep(.32,.95,f));
  c+=vec3(.95,.9,.78)*(stars(uv,16.)+.6*stars(uv+9.,29.))*smoothstep(.75,.35,f);
  c*=1.-.55*dot(uv,uv);
  gl_FragColor=vec4(c+(hash(gl_FragCoord.xy+time)-.5)*.018,1.);}`;

/** Névoa e estrelas atrás de tudo. Sem WebGL, fica o degradê do CSS. */
export function Mist({ phase }: { phase: Phase }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mood = useRef(moods[phase]);
  mood.current = moods[phase];

  useEffect(() => {
    const element = canvas.current!;
    const gl = element.getContext('webgl', { antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const uniforms = { size: at('size'), time: at('time'), flow: at('flow'), low: at('low'), high: at('high') };

    // A névoa é macia: meia resolução e 30 quadros bastam, e sobra máquina para as cartas.
    const resize = () => {
      const scale = Math.min(.5, 800 / innerWidth);
      element.width = innerWidth * scale;
      element.height = innerHeight * scale;
      gl.viewport(0, 0, element.width, element.height);
    };
    resize();
    addEventListener('resize', resize);

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = { low: [...mood.current.low], high: [...mood.current.high], drift: mood.current.drift };
    let flow = Math.random() * 100;
    let last = 0;
    let frame = requestAnimationFrame(function draw(ms) {
      frame = requestAnimationFrame(draw);
      const elapsed = ms - last;
      if (elapsed < 32) return;
      last = ms;
      const seconds = Math.min(elapsed, 100) / 1000;
      const ease = still ? 1 : 1 - Math.exp(-seconds * 1.3);
      for (let i = 0; i < 3; i++) {
        now.low[i]! += (mood.current.low[i]! - now.low[i]!) * ease;
        now.high[i]! += (mood.current.high[i]! - now.high[i]!) * ease;
      }
      now.drift += (mood.current.drift - now.drift) * ease;
      if (!still) flow += seconds * now.drift * 2;
      gl.uniform2f(uniforms.size, element.width, element.height);
      gl.uniform1f(uniforms.time, still ? 0 : (ms / 1000) % 1000);
      gl.uniform1f(uniforms.flow, flow);
      gl.uniform3fv(uniforms.low, now.low);
      gl.uniform3fv(uniforms.high, now.high);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    return () => { cancelAnimationFrame(frame); removeEventListener('resize', resize); };
  }, []);

  return <canvas ref={canvas} className="mist" aria-hidden="true" />;
}
