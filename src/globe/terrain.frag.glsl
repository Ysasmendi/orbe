uniform sampler2D colorMap;
uniform sampler2D altitude;
uniform sampler2D mapAltitude;
uniform sampler2D grain;
uniform sampler2D landCover;
uniform vec3 coverCrop;
uniform sampler2D weather;
uniform vec3 sun;
uniform float localView;
uniform float cloudOpacity;
uniform float drift;
uniform bool terrarium;
uniform bool contours;
uniform float heightScale;
uniform float distanceToTarget;

varying vec2 vEarth;
varying vec2 vAlbedo;
varying vec2 vHeight;
varying vec2 vGrid;
varying vec2 vDetail;
varying vec3 vNormal;
varying vec3 vWorld;

float elevation(vec2 uv) {
  float z=texture2D(mapAltitude,uv).r;
  return z*z*9.;
}

// Use the original local DEM to light the surface while finer relief is
// unavailable. Grain is tied to geographical coordinates and only affects
// the material, never the geometry, border positions or contour heights.
vec3 localMaterial(vec3 base,vec3 normal,float sea,vec3 noise){
  vec2 texel=1./vec2(textureSize(mapAltitude,0));
  float height=elevation(vAlbedo);
  vec2 slope=vec2(elevation(vAlbedo+vec2(texel.x,0.))-elevation(vAlbedo-vec2(texel.x,0.)),
                  elevation(vAlbedo+vec2(0.,texel.y))-elevation(vAlbedo-vec2(0.,texel.y)));
  vec3 east=normalize(vec3(normal.z,0.,-normal.x));
  vec3 north=cross(normal,east);
  vec3 light=normalize(sun+normal*max(0.,.66-dot(sun,normal)));
  vec3 surface=normalize(normal+(-east*slope.x+north*slope.y)*.58);
  float relief=dot(surface,light)-dot(normal,light);
  float steep=smoothstep(.15,1.8,length(slope));
  float graininess=dot(noise,vec3(.16,.095,.07))*(1.+steep);
  vec3 land=base*(1.+graininess+relief*.52);
  land+=vec3(.05,.074,.11)*max(0.,-relief);
  // Restore a distinct coastline when magnifying the low-resolution map.
  float shore=smoothstep(.007,.22,height+.021*noise.g);
  float wet=smoothstep(.09,.49,sea+.065*noise.r)*(1.-shore);
  vec3 shelf=vec3(.05,.49,.59)+vec3(.25,.21,.17)*(1.-sea);
  vec3 water=mix(shelf,base,smoothstep(.4,.99,sea));
  water*=1.+graininess*.45;
  return mix(land,water,wet);
}

void main() {
  vec3 normal=normalize(vNormal);
  vec3 ray=cameraPosition-vWorld;
  float dist=length(ray);
  vec3 eye=ray/dist;
  float facing=clamp(dot(normal,eye),0.,1.);
  vec3 base=texture2D(colorMap,vAlbedo).rgb;
  vec4 terrain=texture2D(altitude,vHeight);
  float depth=terrarium ? (dot(terrain.rg,vec2(65280.,255.))-32768.)*.001 : terrain.r*terrain.r*9.;
  float sea=smoothstep(.04,.17,base.b-base.r)*smoothstep(.0,.13,base.b-base.g+.065);
  float sunlit=dot(normal,sun);
  vec3 color=base;
  vec3 noise=vec3(0.);
  if(terrarium || distanceToTarget<1800.){
    vec2 uv=vEarth*vec2(1024.,512.);
    noise=texture2D(grain,uv*.243).rgb*.4+texture2D(grain,uv).rgb*.52+
          texture2D(grain,uv*5.).rgb*.57+texture2D(grain,uv*24.).rgb*.56-1.025;
  }
  vec3 local=base;
  if(vDetail.x<1. && distanceToTarget<1800.){
    local=mix(base,localMaterial(base,normal,sea,noise),1.-smoothstep(500.,1800.,distanceToTarget));
    color=local;
  }
  // Add slope lighting from the full DEM even between mesh vertices.
  if(terrarium){
    vec2 slope=(terrain.ba*255.-128.)/74.;
    vec3 east=normalize(vec3(normal.z,0.,-normal.x));
    vec3 north=cross(normal,east);
    vec3 reliefNormal=normalize(normal+(-east*slope.x+north*slope.y)*min(3.,heightScale*1.1));
    // Keep the key light above the landscape even during low passes.
    vec3 key=normalize(sun+normal*max(0.,.66-sunlit));
    float light=dot(reliefNormal,key);
    float steep=length(slope);
    float rock=smoothstep(.21,.89,steep+.095*noise.r);
    float ice=smoothstep(.51,.91,base.b);
    // At high zoom a DEM may give 0 over the ocean. Conversely, land in
    // inland depressions can lie below sea level. Prefer the coastline
    // or an actual water classification to testing the sign of the DEM.
    float waterMask=sea*(1.-smoothstep(.0,.015,depth));
    vec3 stone=mix(vec3(.56,.46,.33),vec3(.35,.34,.34),ice);
    color=mix(min(base,vec3(.93)),stone,rock*(.42+.47*ice));
    if(coverCrop.z>0.){
      vec2 coverUV=coverCrop.xy+vGrid*coverCrop.z+noise.gb*.0017;
      vec4 material=texture2D(landCover,coverUV);
      float valid=min(1.,material.a*255./128.);
      float frozen=max(0.,(material.a*255.-128.)/127.);
      // Linear filtering at a transparent ocean edge attenuates RGB as
      // well as validity. Undo that attenuation before blending once.
      material.rgb=clamp(material.rgb/max(.001,valid),0.,1.);
      float dry=smoothstep(-.085,.17,base.r-base.g);
      float warm=smoothstep(0.,.22,base.r-base.b);
      float amount=valid*vDetail.y*(1.-smoothstep(300.,900.,distanceToTarget))*(1.-smoothstep(1.7,3.8,dist/distanceToTarget));
      vec3 forest=mix(vec3(.044,.27,.18),vec3(.245,.36,.11),dry);
      vec3 grass=mix(vec3(.42,.60,.25),vec3(.79,.66,.365),dry);
      grass=mix(grass,vec3(.59,.51,.405),smoothstep(3.,5.6,depth));
      vec3 earth=mix(grass,forest,material.r);
      vec3 mineral=mix(vec3(.46,.395,.32),base*vec3(1.,.96,.89),warm);
      earth=mix(earth,mineral,material.g);
      // Retain broad climatic colour and relief. Finer pixels distinguish
      // rock faces, glacier tongues, treelines and glacial lakes.
      earth=mix(earth,base,.33*(1.-sea));
      earth=mix(earth,stone,.62*rock);
      vec3 snow=mix(vec3(.88,.94,.98),stone,.8*smoothstep(.38,.93,steep));
      earth=mix(earth,snow,frozen);
      color=mix(color,earth,amount*.86);
      waterMask=mix(waterMask,material.b,amount);
    }
    color*=1.+noise.r*.21+noise.g*.075;
    color*=clamp(.66+.55*light,.27,1.08);
    color=mix(color,vec3(.125,.21,.38),.31*(1.-smoothstep(-.3,.46,light)));
    color+=vec3(.095,.076,.05)*smoothstep(.65,.97,light)*(.66-ice);
    // Keep ETOPO's consistent bathymetry across DEM providers and levels.
    // WorldCover supplies the smaller lakes and intricate coastal edges.
    vec3 water=mix(vec3(.028,.335,.445),local,sea);
    float ripple=dot(noise,vec3(.025,.037,.021));
    water+=vec3(.17,.56,.67)*ripple;
    water+=vec3(.035,.09,.13)*pow(1.-facing,3.);
    color=mix(color,water,waterMask);
    color=mix(local,color,vDetail.x);
  }
  if(contours && depth>0.008){
    float stepSize=distanceToTarget<55.?0.1:distanceToTarget<180.?0.25:0.5;
    float level=depth/stepSize;
    float diff=max(.00001,fwidth(level));
    float stroke=1.-smoothstep(.25,1.0,abs(fract(level+.5)-.5)/diff);
    color=mix(color,vec3(.15,.115,.074),.42*stroke*(1.-smoothstep(.2,.8,diff)));
  }
  // Diffuse orbital light with enough fill to keep the far side legible.
  float illumination=.36+.74*smoothstep(-.42,1.0,sunlit);
  illumination=mix(illumination,1.,localView*.9);
  color*=vec3(illumination,illumination*1.01,illumination*1.024);
  color+=vec3(.0,.020,.069)*(1.-illumination);
  float glint=pow(max(0.,dot(normal,normalize(eye+sun))),38.);
  color+=vec3(.32,.44,.47)*glint*sea*(1.-localView);

  if(cloudOpacity>0.0){
    vec2 weatherUV = vEarth - vec2(drift,.006*sin(45.0*vEarth.x+drift*80.));
    float cover=texture2D(weather,weatherUV).r;
    float shadow=texture2D(weather,weatherUV+vec2(-.0014,-.002)).r;
    float cloud=pow(cover,.90)*cloudOpacity;
    color *= 1.-shadow*.14*cloudOpacity;
    color=mix(color,vec3(.96,.977,1.)*min(illumination+.10,1.),cloud*(.38+.62*pow(1.-facing,1.5)));
  }
  // Atmospheric perspective and blue limb scattering.
  float edge=1.-facing;
  float limb=(1.-localView)*(.48+.52*smoothstep(-.6,.83,sunlit));
  color=mix(color,vec3(.19,.46,.93),limb*pow(edge,3.8)*.70);
  color+=limb*vec3(.22,.52,.86)*pow(edge,7.);
  color+=limb*vec3(.59,.53,.31)*pow(edge,15.);
  float relative=dist/distanceToTarget;
  float fog=localView*smoothstep(.9,4.9,relative);
  vec3 haze=mix(vec3(.44,.606,.784),vec3(.76,.843,.906),smoothstep(2.6,5.4,relative));
  gl_FragColor=vec4(mix(color,haze,fog),1.);
}
