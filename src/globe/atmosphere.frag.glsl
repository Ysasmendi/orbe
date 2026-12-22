varying vec3 vPosition;

vec3 cloudLayer(vec3 sky,vec3 dir,vec3 up,float elevation,float h,float mu){
  // March a shallow layer above the visible horizon, with oblique rays
  // travelling further. Integrate transmittance front to back.
  float steps=highQuality?20.:interactive?4.:11.;
  float march=4.8/((.061+elevation)*steps);
  float through=1.;
  vec3 colour=vec3(0.);
  float phase=pow(max(mu,0.),9.);
  float day=smoothstep(-.2,.27,h);
  vec3 shade=mix(vec3(.033,.055,.116),vec3(.375,.477,.61),day);
  shade=mix(shade,vec3(.291,.212,.301),twilight(h)*.8);
  vec3 shine=discLight(h)*smoothstep(-.18,.15,h+.068);
  float jitter=texture2D(grain,gl_FragCoord.xy/256.).b*.29;
  vec3 ray=dir+up*(elevation-dot(dir,up));
  for(int i=0;i<20;i++){
    if(float(i)>=steps || through<.02)break;
    float level=(float(i)+.32+jitter)/steps;
    vec3 p=cameraPosition+ray*((1.5+level*4.8)/(elevation+.061));
    float value=moisture(p)*.89+texture(vapor,p*.222+vec3(drift*8.,0.,0.)).r*.11;
    float bounds=smoothstep(.02,.3,level)*(1.-smoothstep(.31,1.,level));
    float mist=max(0.,(value-.617+.088*bounds)*bounds);
    if(mist<=.0001)continue;
    float alpha=1.-exp(-mist*3.78*march);
    float shadow=interactive?value:moisture(p+sun*.86);
    float direct=clamp(.17+.71*level+4.82*(value-shadow),.04,1.);
    float silver=phase*pow(1.-min(1.,mist*6.),2.);
    vec3 lit=mix(shade,shine,.12+.88*direct)+shine*silver*.41;
    colour+=through*alpha*lit;
    through*=1.-alpha;
  }
  return mix(sky,colour+through*sky,smoothstep(.009,.108,elevation)*.96);
}

vec4 localSky(vec3 dir){
  vec3 up=normalize(cameraPosition);
  float elevation=skyElevation(dir,up);
  float mu=dot(sun,dir);
  float h=dot(sun,up);
  float day=smoothstep(-.17,.23,h);
  vec3 sky=clearAir(h,mu,elevation);
  float a=max(mu,0.);
  float theta=length(dir-sun);
  vec3 radiance=discLight(h)*smoothstep(-.15,.016,h+.05);
  if(showClouds && elevation>.009)sky=cloudLayer(sky,dir,up,elevation,h,mu);
  sky+=radiance*(.022*pow(a,9.)+.196*pow(a,690.)+.379*pow(a,3910.));
  sky+=vec3(1.,1.,.9)*1.12*(1.-smoothstep(.005,.0078,theta));
  float opacity=mix(1.-smoothstep(.04,.31,elevation)*.54,1.,day);
  return vec4(sky,opacity);
}

void main(){
  vec3 dir=normalize(vPosition-cameraPosition);
  if(localView>=.999){
    gl_FragColor=localSky(dir);
    return;
  }
  float distanceToCenter=length(cross(cameraPosition,dir));
  float d=max(0.,distanceToCenter/6371.0088-1.);
  vec3 tangent=normalize(cameraPosition-dir*dot(cameraPosition,dir));
  float a=dot(tangent,sun);
  float daylight=.114+.886*smoothstep(-.57,.84,a);
  float inner=exp(-d*149.);
  float outer=exp(-d*32.);
  float haze=exp(-d*9.);
  float light=inner*.94+outer*.48+haze*.17;
  vec3 blue=vec3(.046,.32,.99)*outer+vec3(.22,.51,.73)*inner;
  blue+=vec3(.048,.15,.45)*haze + vec3(.51,.56,.58)*pow(inner,2.);
  blue+=vec3(.94,.78,.55)*pow(max(0.,a),6.)*(inner+.18*outer);
  blue+=vec3(.72,.19,.015)*pow(inner,2.)*twilight(a);
  blue*=daylight;
  vec4 glow=vec4(blue,min(1.,light*daylight));
  if(localView>0.)glow=mix(glow,localSky(dir),localView);
  gl_FragColor=glow;
}
