// C ABI for the existing continuous-action simulation. Server-only, one party per handle.
#include "ActionDungeon.h"
#include <new>
#if defined(_WIN32)
#define SK_API extern "C" __declspec(dllexport)
#else
#define SK_API extern "C" __attribute__((visibility("default")))
#endif
using namespace skelly::action;
SK_API void* action_create(){return new(std::nothrow) Dungeon(2);}
SK_API void action_destroy(void* p){delete static_cast<Dungeon*>(p);}
SK_API int action_step(void* p,const int* v){if(!p||!v)return 0;std::array<Input,2> in{};for(unsigned i=0;i<2;++i){const int* a=v+6*i;if(a[0]<-1||a[0]>1||a[1]<-1||a[1]>1)return 0;for(unsigned j=2;j<6;++j)if(a[j]<0||a[j]>1)return 0;in[i]={a[0],a[1],a[2]!=0,a[3]!=0,a[4]!=0,a[5]!=0};}static_cast<Dungeon*>(p)->step(in);return 1;}
// Protocol v1: 6 header, 2 x 10 hero, 11 boss integers. No pointers on the wire.
SK_API int action_snapshot(void* p,int* out,int count){if(!p||!out||count!=37)return 0;const auto& d=*static_cast<Dungeon*>(p);if(d.ticks()>2147483647u)return 0;out[0]=int(d.ticks());out[1]=d.victory();out[2]=d.defeated();out[3]=int(d.waltzes());out[4]=d.warningRadius();out[5]=2;for(unsigned i=0;i<2;++i){const auto& h=d.hero(i);int* a=out+6+10*i;a[0]=h.pos.x;a[1]=h.pos.y;a[2]=h.hp;a[3]=h.pulse;a[4]=int(h.shards);a[5]=int(h.cooldown);a[6]=int(h.invulnerable);a[7]=int(h.waltzReady);a[8]=h.contributed;a[9]=d.reward(i);}const auto& b=d.boss();int* a=out+26;a[0]=b.pos.x;a[1]=b.pos.y;a[2]=b.warning.x;a[3]=b.warning.y;a[4]=b.hp;a[5]=b.maxHP;a[6]=b.phase;a[7]=b.warningPhase;a[8]=int(b.telegraph);a[9]=int(b.recovery);a[10]=b.target;return 1;}
