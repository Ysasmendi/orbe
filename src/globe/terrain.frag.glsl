uniform sampler2D colorMap;
uniform sampler2D altitude;
uniform sampler2D landCover;
uniform vec3 coverCrop;
uniform sampler2D weather;
uniform float cloudOpacity;
uniform bool contours;
uniform float orbital;
uniform float lens;
uniform sampler2D opticalMap;
uniform sampler2D summitMap;
uniform vec3 summitCrop;
uniform vec3 opticalCrop;
uniform vec4 opticalEdges;
uniform sampler2D shadowField;
uniform vec3 shadowCrop;
uniform float demWidth;
uniform float shadowWidth;

uniform float worldFront;
uniform float worldChosen;
uniform float worldGround;

varying vec2 vAlbedo;
varying vec2 vHeight;
varying vec2 vGrid;
varying vec2 vDetail;
varying vec3 vNormal;
varying vec3 vWorld;

float meters(vec2 rg) {
  return dot(rg,vec2(65280.,255.))-32768.;
}

// Trace toward the sun above the joined height field in Mercator space.
// Distances account for latitude. A slope bias reduces self-shadowing on
// ridges that have been resampled into the coarser, shared field.
float castShadow(vec3 normal,vec3 east,vec3 north,float depth,float h){
  if(shadowWidth<=0. || h<-.07 || h>.875)return 0.;
  vec2 origin=shadowCrop.xy+vGrid*shadowCrop.z;
  vec2 axis=vec2(dot(sun,east),-dot(sun,north));
  float slope=max(0.,h)/(length(axis)*min(1.48,heightScale));
  float km=shadowWidth*length(normal.xz);
  vec2 stepDir=normalize(axis)/1024.;
  float limit=highQuality?15.:9.;
  float dist=1.44;
  float block=0.;
  for(int i=0;i<15;i++){
    if(float(i)>=limit)break;
    vec2 sampleUV=origin+stepDir*dist;
    if(min(min(sampleUV.x,1.-sampleUV.x),min(sampleUV.y,1.-sampleUV.y))<=.001)break;
    float other=meters(texture2D(shadowField,sampleUV).rg)*.001;
    float angle=(other-depth-.00041*km)/(.0009765625*km*dist);
    block=max(block,(angle-slope)*smoothstep(0.,2.8,dist));
    if(block>.185)break;
    dist=dist*(highQuality?1.32:1.55)+.6;
  }
  return smoothstep(.003,.149,block)*(1.-smoothstep(.72,.875,h));
}

// Signed local curvature at two scales. A concave valley receives less
// diffuse skylight than an exposed crest, even when both face away from the sun.
float enclosure(float depth, float km, float size){
  vec2 stepUV=vec2(size/256.,0.);
  vec2 h=texture2D(altitude,vHeight+stepUV.xy).rg+texture2D(altitude,vHeight-stepUV.xy).rg
        +texture2D(altitude,vHeight+stepUV.yx).rg+texture2D(altitude,vHeight-stepUV.yx).rg;
  float diff=(meters(h*.25)*.001-depth)/max(.001,km*stepUV.x);
  float inset=min(min(vHeight.x,1.-vHeight.x),min(vHeight.y,1.-vHeight.y));
  return clamp(diff,-.46,.46)*smoothstep(.0,stepUV.x,inset);
}

vec3 localMaterial(vec3 base,vec3 normal,float sea,vec3 noise){
  vec2 texel=1./vec2(textureSize(mapAltitude,0));
  float height=elevation(vAlbedo);
  vec2 slope=vec2(elevation(vAlbedo+vec2(texel.x,0.))-elevation(vAlbedo-vec2(texel.x,0.)),
                  elevation(vAlbedo+vec2(0.,texel.y))-elevation(vAlbedo-vec2(0.,texel.y)));
  vec3 east=normalize(vec3(normal.z,0.,-normal.x));
  vec3 north=cross(normal,east);
  vec3 surface=normalize(normal+(-east*slope.x+north*slope.y)*.55);
  float relief=dot(surface,sun)-dot(normal,sun);
  float steep=smoothstep(.15,1.8,length(slope));
  float graininess=dot(noise,vec3(.21,.125,.11))*(1.+steep);
  vec3 land=base*(1.+graininess+relief*.48);
  land+=vec3(.05,.074,.11)*max(0.,-relief);
  float shore=smoothstep(.007,.22,height+.021*noise.g);
  float wet=smoothstep(.09,.49,sea+.065*noise.r)*(1.-shore);
  vec3 shelf=vec3(.05,.49,.59)+vec3(.25,.21,.17)*(1.-sea);
  vec3 water=mix(shelf,base,smoothstep(.4,.99,sea));
  water*=1.+graininess*.45;
  return mix(land,water,wet);
}

float wild(vec4 cover){
  // Fields and settlements are neutral ground in the WorldCover conversion.
  // Never project the optical image onto the neutral class or a missing tile.
  return max(max(cover.r,cover.g),max(cover.b,smoothstep(.51,.62,cover.a)));
}

vec3 naturalTexture(vec3 colour,vec2 coverUV,float amount,vec4 material,float frozen,float rock){
  if(opticalCrop.z<=0. && summitCrop.z<=0.)return colour;
  vec2 uv=opticalCrop.xy+vGrid*opticalCrop.z;
  // Keep the west/east/north/south order returned by transitionEdges.
  vec4 edges=smoothstep(vec4(.0),vec4(.155),vec4(vGrid.x,1.-vGrid.x,vGrid.y,1.-vGrid.y));
  float edge=opticalCrop.z>0. ? max(0.,1.-dot(1.-edges,opticalEdges)):0.;
  // Erode the mask around uncertain land uses. Mild, local contrast
  // restoration gives crests and forests texture without introducing labels.
  float broad=wild(textureLod(landCover,coverUV,1.47));
  float clear=smoothstep(.075,.62,broad)*smoothstep(.06,.68,wild(material));
  float alpha=clear*amount*(1.-smoothstep(420.,760.,distanceToTarget));
  vec3 image=texture2D(opticalMap,uv).rgb;
  vec3 low=textureLod(opticalMap,uv,1.73).rgb;
  vec3 detail=clamp(image-low,vec3(-.25),vec3(.25));
  float lum=dot(image,vec3(.21,.72,.07));
  vec3 tint=mix(vec3(lum),image,1.11);
  tint=tint*vec3(.9,.91,.9)+vec3(.096,.089,.092);
  // Snow, bare rock and trees have quite different reflectance. Do not
  // bake the satellite's already dark shadows into a second night side.
  tint=mix(tint,vec3(.68,.76,.849),frozen*.21);
  float white=smoothstep(.72,.975,lum);
  tint=mix(tint,colour*.63+vec3(.268,.294,.31),white*.6);
  tint=clamp(tint+detail*(.19+.13*rock),.038,1.);
  vec3 result=mix(colour,tint,alpha*edge*(.74+.13*rock));
  if(summitCrop.z>0. && alpha>0.){
    vec2 focus=summitCrop.xy+vGrid*summitCrop.z;
    vec2 d=min(focus,1.-focus);
    float falloff=smoothstep(.0,.155,min(d.x,d.y))*(1.-smoothstep(80.,160.,distanceToTarget));
    vec3 reflectance=texture2D(summitMap,focus).rgb;
    // The local scenes preserve dark rock and sunlit snow in the same
    // exposure. Retain the optical texture but lift terrain already in
    // shadow to avoid doubling the illumination at the acquisition time.
    vec3 large=textureLod(summitMap,focus,3.54).rgb;
    float light=dot(large,vec3(.2126,.7152,.0722));
    float exposure=.72+.47*(1.-smoothstep(.0,.52,light));
    vec3 photo=reflectance*exposure+colour*mix(.18,.28,rock);
    photo+=.092*(1.-smoothstep(.12,.6,light));
    photo=clamp(photo+(reflectance-large)*.16,.038,1.);
    result=mix(result,photo,alpha*falloff*.96);
  }
  return result;
}

vec3 seaSurface(vec3 value,vec3 normal,vec3 eye,float h,float facing){
  vec2 uv=vEarth*vec2(6019.,3010.);
  vec2 delta=vec2(1.,-.66)*drift*4.85;
  vec2 wave=(texture2D(grain,uv+delta).gb-.5)*.064+
            (texture2D(grain,uv*3.93-delta*1.35).br-.5)*.043;
  vec3 east=normalize(vec3(normal.z,0.,-normal.x));
  vec3 n=normalize(normal+wave.x*east+wave.y*cross(normal,east));
  vec3 halfAngle=normalize(eye+sun);
  float angle=max(dot(n,halfAngle),0.);
  float daylight=smoothstep(-.054,.19,h);
  float flash=pow(angle,870.)*.74+pow(angle,176.)*.29+pow(angle,16.)*.062;
  float fresnel=pow(1.-max(0.,dot(n,eye)),4.36);
  vec3 sky=horizonColor(h,dot(sun,-eye));
  vec3 water=mix(value*(.97+(wave.x+wave.y)*.84),sky,.41*fresnel+.049*(1.-facing));
  return water+flash*discLight(h)*daylight;
}

// Territories of a simulated world. Cells are some 20 km wide, so each
// pixel weighs the nine around it. The owner with the most weight wins and
// the lead over the second one measures the distance to the frontier.
vec3 territories(vec3 colour,float ground){
  ivec2 size=textureSize(worldMap,0);
  vec2 at=vEarth*vec2(size)-.5;
  // From orbit several cells fall on one pixel. Spread the nine out.
  vec2 change=fwidth(at);
  float cells=max(change.x*sqrt(max(.0,1.-vNormal.y*vNormal.y)),change.y);
  float stride=clamp(cells*.9,1.,5.);
  at/=stride;
  vec2 centre=floor(at+.5);
  vec2 f=at-centre;
  vec2 low=.5*(.5-f)*(.5-f), mid=.75-f*f, high=.5*(.5+f)*(.5+f);
  float owner[9];
  float weight[9];
  float moment=0., total=0.;
  for(int i=0;i<9;i++){
    ivec2 d=ivec2(i%3,i/3);
    ivec2 cell=ivec2(floor((centre+vec2(d)-1.)*stride+.5));
    cell.x=(cell.x+size.x)%size.x;
    cell.y=clamp(cell.y,0,size.y-1);
    vec4 data=floor(texelFetch(worldMap,cell,0)*255.+.5);
    float w=(d.x==0?low.x:d.x==1?mid.x:high.x)*(d.y==0?low.y:d.y==1?mid.y:high.y);
    owner[i]=data.r;
    weight[i]=data.r>0.?w:0.;
    moment+=weight[i]*(data.g*256.+data.b)/65535.;
    total+=weight[i];
  }
  if(total<=0.)return colour;
  float first=0., second=0., winner=0.;
  for(int i=0;i<9;i++){
    float sum=0.;
    bool repeated=false;
    for(int k=0;k<9;k++){
      if(owner[k]!=owner[i])continue;
      if(k<i)repeated=true;
      sum+=weight[k];
    }
    if(repeated)continue;
    if(sum>first){second=first;first=sum;winner=owner[i];}
    else second=max(second,sum);
  }
  float margin=(first-second)/total;
  float reached=worldFront-moment/total;
  float inside=smoothstep(0.,.006,reached)*ground;
  float light=dot(colour,vec3(.25,.62,.13));
  vec4 tone=texelFetch(worldPalette,ivec2(int(winner+.5),0),0);
  vec3 tint=tone.rgb;
  inside*=tone.a;
  float chosen=worldChosen<0.?1.:abs(winner-worldChosen)<.5?1.25:.62;
  vec3 painted=mix(colour*.55,tint*(.24+1.18*light)*chosen,.74);
  colour=mix(colour,painted,inside);
  // The line keeps the same width on the screen at any distance.
  float far=clamp(cells,0.,1.);
  float edge=1.-smoothstep(mix(.7,.15,far),mix(2.9,.8,far),margin*stride/max(cells,.0001));
  colour=mix(colour,vec3(.03,.05,.09),edge*inside*.86);
  float wave=exp(-max(0.,reached)*70.)*step(0.,reached)*step(worldFront,.999);
  return colour+vec3(1.,.82,.52)*wave*ground*.62;
}

//#orbit
void main() {
  vec3 normal=normalize(vNormal);
  vec3 ray=vRay;
  float dist=length(ray);
  vec3 eye=ray/dist;
  dist/=lens;
  float facing=clamp(dot(normal,eye),0.,1.);
  vec3 base=texture2D(colorMap,vAlbedo).rgb;
  if(crop.z>=0. && overview>0.)base=mix(base,texture2D(worldColor,vEarth).rgb,overview);
  vec3 terrain=terrarium ? heightAndSlope(altitude,vHeight) : vec3(0.);
  float depth=terrarium ? terrain.x*.001 : elevation(vAlbedo);
  if(crop.z>=0. && overview>0.){
    float low=textureLod(worldHeight,vEarth,0.).r;
    depth=mix(depth,low*low*9.,overview);
  }
  float sea=smoothstep(.04,.17,base.b-base.r)*smoothstep(.0,.13,base.b-base.g+.065);
  float sunlit=dot(normal,sun);
  float dawn=twilight(sunlit);
  float day=smoothstep(-.15,.135,sunlit);
  vec3 color=base;
  vec3 noise=vec3(0.);
  if(terrarium || distanceToTarget<1800.){
    vec2 uv=vEarth*vec2(1024.,512.);
    noise=texture2D(grain,uv*.243).rgb*.4+texture2D(grain,uv).rgb*.52-.46;
    if(!interactive)noise+=texture2D(grain,uv*5.).rgb*.57+texture2D(grain,uv*24.).rgb*.56-.565;
  }
  // Continental-scale texture stays anchored to the ground as the user
  // pans. At this scale the fine grain above averages to a uniform grey.
  if(regional>0. && !interactive){
    vec3 canopy=texture2D(grain,vEarth*vec2(55.,31.)).rgb-.5;
    vec3 scrub=texture2D(grain,vEarth*vec2(16.,12.)).rgb-.5;
    noise+=regional*(.73*canopy+.32*scrub);
  }
  vec3 local=base;
  if(vDetail.x<1. && distanceToTarget<1800.){
    local=mix(base,localMaterial(base,normal,sea,noise),1.-smoothstep(500.,1800.,distanceToTarget));
    color=local;
  }
  float waterMask=sea*(1.-smoothstep(.0,.015,depth));
  if(terrarium){
    vec2 slope=terrain.yz;
    // On level ground the height model holds more noise than shape. A low
    // sun would turn it into stains that no one could see from a cockpit.
    slope*=mix(1.,smoothstep(-.05,.26,length(slope)),(1.-smoothstep(9.,30.,dist))*.8);
    vec3 east=normalize(vec3(normal.z,0.,-normal.x));
    vec3 north=cross(normal,east);
    // Fine-grained roughness is fixed to the rock face. It influences
    // reflectance, never the positions of peaks, borders or contours.
    vec2 face=vEarth*vec2(3420.,1710.)+vec2(.036,-.052)*depth;
    vec2 grainSlope=texture2D(grain,face).gb-.5;
    float close=(1.-smoothstep(80.,315.,distanceToTarget));
    vec2 oriented=slope+(grainSlope+.52*noise.rb)*(.034+min(.25,.36*length(slope)))*close;
    vec3 reliefNormal=normalize(normal+(-east*oriented.x+north*oriented.y)*min(2.3,heightScale*1.23));
    float light=dot(reliefNormal,sun);
    float steep=length(slope);
    float rock=smoothstep(.21,.89,steep+.095*noise.r);
    float ice=smoothstep(.51,.91,base.b);
    vec4 kind=vec4(0.);
    vec3 stone=mix(vec3(.536,.45,.362),vec3(.335,.34,.355),ice);
    color=mix(min(base,vec3(.93)),stone,rock*(.42+.47*ice));
    if(coverCrop.z>0.){
      vec2 coverUV=coverCrop.xy+vGrid*coverCrop.z+noise.gb*.0017;
      vec4 material=texture2D(landCover,coverUV);
      float valid=min(1.,material.a*255./128.);
      float frozen=max(0.,(material.a*255.-160.)/95.);
      material.rgb=clamp(material.rgb/max(.001,valid),0.,1.);
      float dry=smoothstep(-.085,.17,base.r-base.g);
      float warm=smoothstep(0.,.22,base.r-base.b);
      float amount=valid*vDetail.y*(1.-smoothstep(445.,900.,distanceToTarget))*(1.-smoothstep(1.94,4.4,dist/distanceToTarget));
      vec3 forest=mix(vec3(.046,.235,.135),vec3(.245,.32,.11),dry);
      vec3 grass=mix(vec3(.386,.553,.25),vec3(.74,.595,.345),dry);
      grass=mix(grass,vec3(.53,.465,.39),smoothstep(2.3,4.8,depth));
      vec3 earth=mix(grass,forest,material.r);
      vec3 mineral=mix(vec3(.454,.405,.364),base*vec3(1.,.96,.89),warm);
      earth=mix(earth,mineral,material.g);
      earth=mix(earth,base,.31*(1.-sea));
      earth=mix(earth,stone,.68*rock);
      vec3 snow=mix(vec3(.862,.917,.982),stone,.8*smoothstep(.38,.93,steep));
      earth=mix(earth,snow,frozen);
      color=mix(color,earth,amount*.79);
      color=naturalTexture(color,coverUV,amount,material,frozen,rock);
      waterMask=mix(waterMask,material.b,amount);
      kind=vec4(material.rgb,frozen)*amount;
    }
    float hollow=0.;
    if(dist<34. && !interactive && crags>0.){
      Ground ground=closeUp(color,reliefNormal,normal,kind.rgb,max(kind.a,ice*(1.-kind.a)*.6),rock,
                            smoothstep(-.02,.12,color.r-color.g),east,north,depth,dist);
      color=ground.color;
      reliefNormal=ground.normal;
      hollow=ground.cover;
      light=dot(reliefNormal,sun);
    }
    float shade=castShadow(normal,east,north,depth,sunlit);
    float km=demWidth*length(normal.xz);
    float aperture=interactive?0.:enclosure(depth,km,3.8)*.64+enclosure(depth,km,13.)*.36;
    float skyFill=dot(reliefNormal,normalize(normal+.63*north-.32*east));
    float exposure=clamp(.65+.4*skyFill-.96*aperture,.47,1.27);
    float diffuse=smoothstep(-.145,.98,light)*(1.-shade);
    float bounce=smoothstep(-.35,.67,light)*(1.-shade*.82);
    vec3 indirect=mix(vec3(.401,.482,.607),vec3(.545,.602,.682),bounce)*exposure;
    vec3 direct=discLight(sunlit)*(.67-.115*sunlit)*diffuse;
    float strata=texture2D(grain,face*vec2(1.13,1.76)+oriented*.027).r-.5;
    color*=1.+noise.r*.188+noise.g*.153+noise.b*.123+close*strata*(.14+.15*rock);
    // The blue fill belongs to the thick air of a view from orbit. A few
    // kilometres away the shade is nearly neutral and the sun is warm.
    float nearness=1.-smoothstep(6.,45.,dist);
    float grey=dot(indirect,vec3(.3,.5,.2));
    indirect=mix(indirect,vec3(grey)*vec3(.93,1.,1.12)*.86,nearness*.8);
    direct*=mix(vec3(1.),vec3(1.2,1.12,.98),nearness);
    color*=mix(vec3(.69,.78,.93)*exposure,indirect+direct,min(1.,day*.72+.28));
    color*=(1.-.29*aperture)*(1.-hollow);
    color+=vec3(.031,.061,.092)*(1.-bounce)*(1.-.75*nearness);
    color+=smoothstep(.67,.97,light)*(.049-.043*ice)*discLight(sunlit);
    float peak=max(color.r,max(color.g,color.b));
    if(peak>.755)color*=(.755+.245*(1.-exp((.755-peak)/.277)))/peak;
    color=mix(local,color,vDetail.x);
  }
  if(regional<1. && localView>.01 && waterMask>.004){
    vec3 water=mix(vec3(.039,.327,.439),local,sea);
    // Rivers and lakes carry silt and shade. Keep the open sea as it was.
    water=mix(water,vec3(.075,.17,.16)+.16*color,(1.-smoothstep(12.,60.,dist))*(1.-sea));
    water=seaSurface(water,normal,eye,sunlit,facing);
    color=mix(color,water,waterMask*localView);
  }
  if(regional>0.){
    // The darkest submarine trenches have almost no blue chroma. In
    // this palette they are uniquely dark at mean sea level.
    float dark=(1.-smoothstep(.085,.18,max(base.r,base.g)))*(1.-smoothstep(.006,.045,depth));
    float salt=max(smoothstep(.045,.65,sea)*(1.-smoothstep(.17,.39,base.r)),dark);
    vec3 surface=regionalSea(base);
    if(salt<1.){
      vec3 land=regionalLand(color,normal,vAlbedo,noise,sunlit);
      surface=mix(land,surface,salt);
    }
    color=mix(color,surface,regional);
  }
  if(contours){
    float stepSize=distanceToTarget<55.?0.1:distanceToTarget<180.?0.25:0.5;
    float contourHeight=terrarium ? mix(elevation(vAlbedo),depth,vDetail.x) : depth;
    float level=contourHeight/stepSize;
    // Take derivatives before testing land or slope. Constant-height
    // plateaux at an exact multiple of the interval are not contour lines.
    float diff=fwidth(level);
    float stroke=1.-smoothstep(.25,1.0,abs(fract(level+.5)-.5)/max(diff,.00001));
    stroke*=smoothstep(.00003,.0002,diff)*(1.-smoothstep(.2,.8,diff));
    color=mix(color,vec3(.15,.115,.074),.42*stroke*step(.008,contourHeight));
  }
  if(worldFront>=0.)color=territories(color,worldGround<.5?1.-waterMask:worldGround<1.5?1.:waterMask);
  if(pastMix>=0.)color=centuries(color,1.-waterMask);
  if(orbital>=1.){
    gl_FragColor=vec4(throughAir(orbitSurface(color,normal,eye,sea,cloudOpacity),eye),1.);
    return;
  }
  vec3 ground=color;
  float illumination=.21+.9*smoothstep(-.34,.83,sunlit);
  illumination=mix(illumination,.29+.73*day,localView*.93);
  illumination=mix(illumination,.25+.75*smoothstep(-.24,.39,sunlit),regional*.76);
  vec3 temperature=mix(vec3(.54,.747,1.09),vec3(1.),smoothstep(-.45,.29,sunlit));
  temperature=mix(temperature,vec3(1.08,.913,.844),dawn*.63);
  color*=temperature*illumination;
  color+=vec3(.0,.012,.052)*(1.-illumination);
  float glint=pow(max(0.,dot(normal,normalize(eye+sun))),49.);
  color+=vec3(.31,.43,.45)*glint*sea*(1.-localView)*(1.-regional*.86);

  if(cloudOpacity>0.0){
    vec2 weatherUV = vEarth - vec2(drift,.006*sin(45.0*vEarth.x+drift*80.));
    float cover=texture2D(weather,weatherUV).r;
    float shadow=texture2D(weather,weatherUV+vec2(-.0014,-.002)).r;
    float cloud=pow(cover,.90)*cloudOpacity;
    color *= 1.-shadow*.218*cloudOpacity;
    color=mix(color,vec3(.96,.977,1.)*temperature*min(illumination+.08,1.),cloud*(.39+.61*pow(1.-facing,1.5)));
  }
  float edge=1.-facing;
  float limb=(1.-localView)*(.17+.83*smoothstep(-.53,.61,sunlit));
  color=mix(color,vec3(.19,.46,.93),limb*pow(edge,3.8)*.70);
  color+=limb*vec3(.22,.52,.86)*pow(edge,7.);
  color+=limb*vec3(.59,.53,.31)*pow(edge,15.);
  float relative=dist/distanceToTarget;
  float grazing=1.-smoothstep(.17,.48,facing);
  // Density falls with altitude. Long oblique rays keep progressively
  // fainter silhouettes all the way to the curved geometric horizon.
  float thickness=max(0.,relative-.78);
  float density=mix(.285,.352,grazing)*(1.-.24*smoothstep(1.,6.,depth));
  float fog=localView*(1.-exp(-density*thickness*(.54+.53*smoothstep(.27,2.4,thickness))));
  fog*=1.-.56*waterMask;
  fog=mix(fog,localView,smoothstep(4.5,10.,relative)*(.93-.55*waterMask));
  if(!interactive && localView>.72 && showClouds && relative>.69){
    float valley=(1.-smoothstep(.25,3.4,depth))*(1.-waterMask);
    float wisp=smoothstep(.425,.73,moisture(vWorld*.72));
    fog+=min(1.-fog,wisp*valley*(.09+.18*dawn)*smoothstep(.69,1.95,relative));
  }
  if(fog>.0001){
    vec3 up=normalize(cameraPosition);
    float h=dot(sun,up), mu=dot(sun,-eye);
    vec3 haze=horizonColor(h,mu)*vec3(.53,.67,.95);
    if(relative>1.48)haze=mix(haze,clearAir(h,mu,skyElevation(-eye,up)),smoothstep(1.48,6.35,relative));
    color=mix(color,haze,clamp(fog,0.,1.));
  }
  if(lamps>0. && orbital<1.){
    float dusk=(1.-smoothstep(-.1,.03,sunlit))*(1.-studio)*smoothstep(260.,1500.,distanceToTarget);
    if(dusk>0.)color+=lampLight(vEarth,0.)*dusk*lamps*(1.-fog);
  }
  if(moon.w>.5)color*=adapted(moonShade(vWorld));
  if(orbital>0.){
    vec3 distant=throughAir(orbitSurface(ground,normal,eye,sea,cloudOpacity),eye);
    color=mix(color,distant,orbital);
  }
  gl_FragColor=vec4(color,1.);
}
