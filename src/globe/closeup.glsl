// The last kilometres before the ground. Every surface repeats a whole
// number of times in 64 units, so tiles of any level meet without a seam.
// Trees are drawn below 60 km and city lights above 260 km, so both use one
// picture: devices only promise sixteen for the whole shader.
uniform sampler2D nightMap;
uniform sampler2D rockMap;
uniform float crags;
varying vec2 vFine;
varying vec3 vRay;

struct Ground {
  vec3 color;
  vec3 normal;
  float cover;   // how far trees and cracks close the view of the sky
};

vec3 bend(vec2 slope,vec3 east,vec3 north){
  return -east*slope.x+north*slope.y;
}

// Rock is read on the plane and on two vertical walls. A cliff that is a
// single row of height samples still shows its own face.
vec4 wall(vec2 uv,float height,vec3 weight,vec3 east,vec3 north,vec3 up,out vec3 lean){
  vec4 a=texture2D(rockMap,uv);
  vec4 b=texture2D(rockMap,vec2(uv.x,-height)+.37);
  vec4 c=texture2D(rockMap,vec2(uv.y,-height)+.71);
  vec2 p=a.xy-.5, q=b.xy-.5, r=c.xy-.5;
  lean=weight.z*bend(p,east,north)
      +weight.y*(-east*q.x+up*q.y)
      +weight.x*(north*r.x+up*r.y);
  return a*weight.z+b*weight.y+c*weight.x;
}

// material: forest, bare ground, water. Slopes are in metres per metre.
Ground closeUp(vec3 color,vec3 normal,vec3 flatNormal,vec3 material,float frozen,float rock,
               float dry,vec3 east,vec3 north,float depth,float km){
  Ground g=Ground(color,normal,0.);
  float unit=.15287*length(flatNormal.xz);         // kilometres per unit
  float amount=1.-smoothstep(9.,34.,km);
  if(amount<=0.)return g;
  float near=1.-smoothstep(1.6,8.,km);
  float height=depth/unit;
  vec3 facing=vec3(dot(normal,east),dot(normal,north),dot(normal,flatNormal));
  vec3 weight=pow(abs(facing),vec3(4.));
  weight/=weight.x+weight.y+weight.z;
  float steep=1.-facing.z;

  vec3 broadLean, fineLean=vec3(0.);
  vec4 broad=wall(vFine*.125,height*.125,weight,east,north,flatNormal,broadLean);
  vec4 small=vec4(.5,.5,.5,0.);
  if(near>0.)small=wall(vFine,height,weight,east,north,flatNormal,fineLean);
  float mottle=broad.b+near*(small.b-.5)*.7-.5;

  float snow=frozen*(1.-smoothstep(.26,.5,steep+.18*mottle));
  float stone=max(rock,smoothstep(.10,.32,steep+.12*mottle))*(1.-snow);
  float trees=material.r*(1.-stone*.8)*(1.-snow);
  float water=smoothstep(.35,.7,material.b);
  float open=(1.-stone)*(1.-trees)*(1.-snow)*(1.-water);
  float sand=open*smoothstep(.45,.9,material.g)*dry*(1.-smoothstep(.04,.13,steep));
  vec3 lean=vec3(0.);

  // Beds of rock run level along the wall and wander with the relief.
  float beds=texture2D(rockMap,vec2(vFine.x*.03125+vFine.y*.015625,height*.31+broad.b*.22)).b;
  float ledge=texture2D(rockMap,vec2(vFine.y*.0625,height*1.7+small.b*.09)).b;
  float bands=(beds-.5)*1.05+near*(ledge-.5)*.55;
  float gaps=max(broad.a*.5,small.a*near*.6);
  vec3 face=g.color*(1.+bands*smoothstep(.05,.4,steep)*.78+mottle*.95)*(1.-.55*gaps);
  g.color=mix(g.color,face,stone);
  lean+=stone*(broadLean*2.3+fineLean*1.5);
  g.cover+=stone*gaps*.32;

  // Snow keeps the large forms and drops the small ones. The wind combs it.
  float comb=texture2D(rockMap,vec2(vFine.x*.5+vFine.y*.25,vFine.y*2.-vFine.x)).b-.5;
  g.color=mix(g.color,vec3(.90,.93,.97),snow*.55)*(1.+snow*(.05*mottle+.05*comb*near));
  lean+=snow*(broadLean*.30+near*fineLean*.16);

  // Crowns some nine metres wide. From higher up only their groups remain.
  vec2 stray=(broad.xy+small.xy*.4-.7)*.16;
  vec4 crown=texture2D(nightMap,vFine+stray);
  vec4 grove=texture2D(nightMap,vFine.yx*.359375+stray*1.7);
  vec4 stand=texture2D(nightMap,vFine*.078125-stray);
  float leaf=mix(.55*grove.b+.45*stand.b,.62*crown.b+.38*grove.b,near);
  vec3 wood=g.color*(.66+.52*leaf)*(1.+.5*(crown.a-.5)*near+.34*(grove.a-.5)+.55*mottle);
  wood*=mix(vec3(1.06,1.,.92),vec3(.9,1.02,.86),mix(stand.a,crown.a,near*.6));
  // Under the trees that stand beside the camera there is only shade.
  wood*=mix(1.,.55,1.-smoothstep(.55,1.15,km));
  g.color=mix(g.color,wood,trees);
  lean+=trees*(bend(crown.xy-.5,east,north)*1.15*near+bend(grove.yx-.5,east,north)*.75
              +bend(stand.xy-.5,east,north)*.6);
  g.cover+=trees*(1.-leaf)*.3;

  // Meadow and scree, then dunes with ripples where the ground is bare.
  float lush=max(0.,g.color.g-max(g.color.r,g.color.b));
  vec3 plain=(g.color-vec3(.05,.62,.1)*lush)*(1.+.75*mottle+near*.42*(small.b-.5));
  g.color=mix(g.color,plain,open*(1.-sand));
  lean+=open*(1.-sand)*(broadLean*.55+fineLean*.5*(.5+material.g));
  if(sand>0.){
    float drift=broad.b*5.+vFine.x*.7853982+vFine.y*1.5707963;
    float phase=vFine.x*62.8318531+vFine.y*31.4159265+broad.b*34.+small.b*3.;
    float ripple=cos(phase)*near*(1.-smoothstep(.5,2.2,fwidth(phase)));
    lean+=sand*(bend(vec2(.82,.41)*(ripple*.09*smoothstep(.36,.62,broad.b)+.05*cos(drift*2.)),east,north)+broadLean*.2);
    g.color*=1.+sand*(.11*mottle+.03*ripple);
  }
  g.normal=normalize(normal+lean*amount*(1.-water));
  g.color=mix(color,g.color,amount*(1.-water));
  g.cover*=amount*(1.-water);
  return g;
}
