// C ABI for the existing continuous-action simulation. Server-only, one party per handle.
#include "ActionDungeon.h"
#include "ExpeditionCultivation.h"
#if !defined(__wasm__)
#include <new>
#endif
#if defined(_WIN32)
#define SK_API extern "C" __declspec(dllexport)
#else
#define SK_API extern "C" __attribute__((visibility("default")))
#endif
using namespace skelly::action;
#if defined(__wasm__)
// Offline preview uses one static instance. Native server handles remain heap allocated.
static Dungeon wasmDungeon;
static int wasmBuffer[800];
SK_API int* action_buffer(){return wasmBuffer;}
SK_API void* action_create(){wasmDungeon=Dungeon(2);return &wasmDungeon;}
SK_API void action_destroy(void*){}
extern "C" void* memcpy(void* dst,const void* src,unsigned n){auto* d=(unsigned char*)dst;auto* s=(const unsigned char*)src;for(unsigned i=0;i<n;++i)d[i]=s[i];return dst;}
extern "C" void* memset(void* dst,int v,unsigned n){auto* d=(unsigned char*)dst;for(unsigned i=0;i<n;++i)d[i]=(unsigned char)v;return dst;}
#else
SK_API void* action_create(){return new(std::nothrow) Dungeon(2);}
SK_API void action_destroy(void* p){delete static_cast<Dungeon*>(p);}
#endif
SK_API int action_step(void* p,const int* v){if(!p||!v)return 0;std::array<Input,2> in{};for(unsigned i=0;i<2;++i){const int* a=v+6*i;if(a[0]<-1||a[0]>1||a[1]<-1||a[1]>1)return 0;for(unsigned j=2;j<6;++j)if(a[j]<0||a[j]>1)return 0;in[i]={a[0],a[1],a[2]!=0,a[3]!=0,a[4]!=0,a[5]!=0};}static_cast<Dungeon*>(p)->step(in);return 1;}
// Protocol v1: 6 header, 2 x 10 hero, 11 boss integers. No pointers on the wire.
SK_API int action_snapshot(void* p,int* out,int count){if(!p||!out||count!=37)return 0;const auto& d=*static_cast<Dungeon*>(p);if(d.ticks()>2147483647u)return 0;out[0]=int(d.ticks());out[1]=d.victory();out[2]=d.defeated();out[3]=int(d.waltzes());out[4]=d.warningRadius();out[5]=int(d.players());for(unsigned i=0;i<2;++i){const auto& h=d.hero(i);int* a=out+6+10*i;a[0]=h.pos.x;a[1]=h.pos.y;a[2]=h.hp;a[3]=h.pulse;a[4]=int(h.shards);a[5]=int(h.cooldown);a[6]=int(h.invulnerable);a[7]=int(h.waltzReady);a[8]=h.contributed;a[9]=d.reward(i);}const auto& b=d.boss();int* a=out+26;a[0]=b.pos.x;a[1]=b.pos.y;a[2]=b.warning.x;a[3]=b.warning.y;a[4]=b.hp;a[5]=b.maxHP;a[6]=b.phase;a[7]=b.warningPhase;a[8]=int(b.telegraph);a[9]=int(b.recovery);a[10]=b.target;return 1;}
// Optional offline expedition presentation ABI. Legacy network protocol stays v1.
SK_API void* expedition_create(){
#if defined(__wasm__)
    wasmDungeon=Dungeon(expeditionLayout(),1,true);return &wasmDungeon;
#else
    return new(std::nothrow) Dungeon(expeditionLayout(),1,true);
#endif
}
SK_API void* expedition_resonant_create(){
#if defined(__wasm__)
    wasmDungeon=Dungeon(expeditionLayout(),1,true,true);return &wasmDungeon;
#else
    return new(std::nothrow) Dungeon(expeditionLayout(),1,true,true);
#endif
}
SK_API int expedition_resonant_step(void* p,const int* v){
    if(!p||!v||!static_cast<Dungeon*>(p)->resonant()||v[0]<-1||v[0]>1||v[1]<-1||v[1]>1||v[6]<0||v[6]>4)return 0;
    for(unsigned j=2;j<6;++j)if(v[j]<0||v[j]>1)return 0;
    static_cast<Dungeon*>(p)->step({Input{v[0],v[1],v[2]!=0,v[3]!=0,v[4]!=0,v[5]!=0,unsigned(v[6])},Input{}});return 1;
}
SK_API int expedition_resonance(void* p,int* out,int count){
    if(!p||!out||count!=7||!static_cast<Dungeon*>(p)->resonant())return 0;
    const auto& h=static_cast<Dungeon*>(p)->hero(0);
    out[0]=int(h.resonance);out[1]=int(h.phrase);out[2]=int(h.phraseAge);out[3]=int(h.artCooldown);out[4]=int(h.lastArt);out[5]=int(h.artsCast);out[6]=int(h.artResult);return 1;
}
SK_API int expedition_layout(void* p,int* out,int count){
    if(!p||!out)return 0;
    const auto& d=*static_cast<Dungeon*>(p);if(!d.expedition())return 0;
    const auto& m=d.layout();if(count!=10+m.width*m.height)return 0;
    out[0]=m.width;out[1]=m.height;out[2]=m.spawn.x;out[3]=m.spawn.y;
    for(unsigned j=0;j<3;++j){out[4+j*2]=m.objectives[j].x;out[5+j*2]=m.objectives[j].y;}
    for(int y=0;y<m.height;++y)for(int x=0;x<m.width;++x)out[10+y*m.width+x]=m.open(x,y);
    return 1;
}
SK_API int expedition_guards(void* p,int* out,int count){
    if(!p||!out||count!=30)return 0;
    const auto& d=*static_cast<Dungeon*>(p);if(!d.expedition())return 0;
    for(unsigned j=0;j<3;++j){const auto& g=d.guards()[j];int* a=out+10*j;
        a[0]=g.pos.x;a[1]=g.pos.y;a[2]=g.hp;a[3]=g.maxHP;a[4]=int(g.state);a[5]=int(g.timer);a[6]=g.warning.x;a[7]=g.warning.y;a[8]=g.range;a[9]=g.target;
    }return 1;
}

// Additive local view; the original network snapshot stays byte-for-byte unchanged.
SK_API int expedition_cultivation(void* p,int* out,int count){
    if(!p||!out||count!=8||!static_cast<Dungeon*>(p)->resonant())return 0;
    const auto s=skelly::expeditionCultivation(*static_cast<Dungeon*>(p));
    out[0]=s.realm;out[1]=s.level;out[2]=s.spiritualQi;out[3]=skelly::qi_required_for_next_level(s);
    out[4]=s.masteryNotes;out[5]=s.relicsAttuned;out[6]=s.trialMask;out[7]=skelly::mastery_required_for_breakthrough(0);return 1;
}

// Read-only layout for the networked trial. Existing v1 snapshots remain unchanged.
SK_API int action_layout(void* p,int* out,int count){
    if(!p||!out)return 0;
    const auto& m=static_cast<Dungeon*>(p)->layout();
    if(count!=12+m.width*m.height)return 0;
    out[0]=m.width;out[1]=m.height;out[2]=m.spawn.x;out[3]=m.spawn.y;
    out[4]=m.guardian.x;out[5]=m.guardian.y;
    for(unsigned j=0;j<3;++j){out[6+j*2]=m.objectives[j].x;out[7+j*2]=m.objectives[j].y;}
    for(int y=0;y<m.height;++y)for(int x=0;x<m.width;++x)out[12+y*m.width+x]=m.open(x,y);
    return 1;
}

#if !defined(__wasm__)
// Opt-in native cooperative wilderness. Original action_create and WASM ABI unchanged.
SK_API void* action_wilderness_create(){return new(std::nothrow) Dungeon(wildernessLayout(),2,true,false,true);}
SK_API void* action_continuous_create(){return new(std::nothrow) Dungeon(wildernessLayout(),2,true,false,true,true);}
SK_API int action_continuous_progress(void* p,int* out,int count){
    if(!p||!out||count!=17)return 0;
    const auto& d=*static_cast<Dungeon*>(p);if(!d.continuous())return 0;
    out[0]=int(d.bossDeaths());out[1]=int(d.bossRest());
    for(unsigned j=0;j<3;++j)out[2+j]=int(d.guardRest(j));
    for(unsigned i=0;i<2;++i){
        int* a=out+5+6*i;a[0]=int(d.heroRest(i));a[1]=int(d.bossClears(i));a[2]=d.attackBonus(i);
        for(unsigned j=0;j<3;++j)a[3+j]=int(d.guardKills(i,j));
    }return 1;
}
#endif
