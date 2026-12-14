#include "ActionLayoutIO.h"
#include "ActionDungeonSmoke.h"
#include <iostream>
#include <stdexcept>
#include <string>
using namespace skelly::action;
int n=0;void check(bool b,const char* what){++n;if(!b)throw std::runtime_error(std::string(what));}
struct Driver{Dungeon d;explicit Driver(unsigned count=1):d(count){}void step(Input a={},Input b={}){d.step({a,b});}void travel(Vec goal,bool both=false){for(int k=0;k<1500;++k){const auto p=d.hero(0).pos;if(dist2(p,goal)<=20*20)return;const int x=std::abs(p.x-goal.x)<=12?0:(goal.x>p.x?1:-1),y=std::abs(p.y-goal.y)<=12?0:(goal.y>p.y?1:-1);Input in{x,y};step(in,both?in:Input{});}throw std::runtime_error("travel failed");}void collect(bool both=false){for(Vec p:{Vec{5,9},Vec{5,3},Vec{5,15},Vec{12,15},Vec{18,15},Vec{18,9},Vec{18,7},Vec{19,7},Vec{19,3},Vec{18,3}}){travel(centre(p),both);step({0,0,false,false,true},both?Input{0,0,false,false,true}:Input{});}check(d.hero(0).shards==7,"three fragments");if(both)check(d.hero(1).shards==7,"partner fragments");}};
int main(){const auto smoke=runSmoke();check(smoke.success,"packaged action smoke");Layout parsed;check(readLayout("SKMAP1 5 3 100 0 0 4 2 1 0 2 0 3 0 ..... ..... .....",parsed),"read edge tiles");Dungeon edge(parsed);check(edge.walkable(edge.hero(0).pos),"edge spawn valid");check(!readLayout("SKMAP1 5 3 100 0 0 4 2 1 0 2 0 3 0 ..... ..... ..... extra",parsed),"reject extra tokens");check(parsed.width==5,"failed import does not mutate map");check(!readLayout("SKMAP1 65 3 100",parsed),"reject oversized input");check(!readLayout(std::string(20001,' '),parsed),"reject large input");auto map=defaultLayout();check(map.valid(),"map valid");check(map.width*map.height==475,"larger world");auto invalid=map;invalid.width=65;check(!invalid.valid(),"oversize map");invalid=map;invalid.objectives[1]=map.spawn;check(!invalid.valid(),"overlap");invalid=map;invalid.floor[std::size_t(0)]=true;check(!invalid.valid(),"isolated tile");Driver a;auto start=a.d.hero(0).pos;a.step({1,0});check(a.d.hero(0).pos.x-start.x==16,"subtile move");a.step({999,-999});check(a.d.hero(0).pos.x-start.x==27,"clamped axes");for(int k=0;k<100;++k)a.step({-1,0});check(a.d.walkable(a.d.hero(0).pos),"wall collision");check(a.d.hero(0).pos.x<200,"left boundary");check(a.d.reward(0)==0,"no early reward");Driver solo;solo.collect();solo.travel(centre({18,9}));bool p2=false,p3=false,tele=false;for(int k=0;k<1200&&!solo.d.victory()&&solo.d.hero(0).hp>0;++k){const auto b=solo.d.boss();tele|=b.telegraph>0;const auto h=solo.d.hero(0);const bool dodge=b.telegraph==1&&!h.invulnerable;Input in{0,0,true,dodge};if(dist2(h.pos,b.pos)>410*410){in.x=(b.pos.x>h.pos.x)-(b.pos.x<h.pos.x);in.y=(b.pos.y>h.pos.y)-(b.pos.y<h.pos.y);}solo.step(in);p2|=solo.d.boss().phase==2;p3|=solo.d.boss().phase==3;}check(tele,"telegraph");check(p2&&p3,"three phases");check(solo.d.victory(),"solo defeat guardian");check(solo.d.reward(0)==1,"reward");const auto tick=solo.d.ticks();solo.step();check(solo.d.ticks()==tick&&solo.d.reward(0)==1,"no duplicate completion");Driver duo(2);duo.collect(true);duo.travel(centre({18,9}),true);auto hp=duo.d.boss().hp;duo.step({0,0,false,false,false,true});check(duo.d.waltzes()==0,"one actor cannot harmonize");duo.step({}, {0,0,false,false,false,true});check(duo.d.waltzes()==1&&duo.d.boss().hp==hp-55,"cooperative waltz");for(int k=0;k<10;++k)duo.step({0,0,false,false,false,true},{0,0,false,false,false,true});check(duo.d.waltzes()==1,"cooldown");
    for(int k=0;k<1000&&!duo.d.victory()&&!duo.d.defeated();++k){const auto b=duo.d.boss();const auto h=duo.d.hero(0);Input in{0,0,true,b.telegraph==1&&!h.invulnerable};if(dist2(h.pos,b.pos)>410*410){in.x=(b.pos.x>h.pos.x)-(b.pos.x<h.pos.x);in.y=(b.pos.y>h.pos.y)-(b.pos.y<h.pos.y);}duo.step(in,in);}
    check(duo.d.victory()&&duo.d.reward(0)==1&&duo.d.reward(1)==1,"both players finish and own reward");
    Driver death;death.collect();death.travel(centre({18,9}));for(int k=0;k<2000&&!death.d.defeated();++k)death.step();check(death.d.defeated()&&!death.d.victory()&&death.d.reward(0)==0,"unguarded player can lose");
    const auto stopped=death.d.ticks();death.step({1,0,true,true});check(death.d.ticks()==stopped,"defeat freezes simulation");
    Driver guard;guard.collect();guard.travel(centre({18,9}));for(int k=0;k<300&&guard.d.boss().telegraph!=1;++k)guard.step();check(guard.d.boss().telegraph==1,"warning resolves on fixed tick");int health=guard.d.hero(0).hp;guard.step({0,0,false,true});check(guard.d.hero(0).hp==health,"timed dodge avoids strike");
    Layout big;big.width=64;big.height=64;big.spawn={0,0};big.guardian={63,63};big.objectives={{{1,0},{2,0},{3,0}}};big.floor.fill(true);check(big.valid(),"full 4096 tile draft");Dungeon bigRun(big);check(bigRun.walkable(bigRun.hero(0).pos),"large map spawn");
    check(!bigRun.walkable({2147483647,0})&&!bigRun.walkable({-2147483647,0}),"reject extreme coordinates");
    const auto forest=wildernessLayout();check(forest.valid(),"connected forest layout");
    check(forest.width==43&&forest.height==33,"larger wilderness");
    Dungeon wild(forest,2,true,false,true);check(wild.players()==2&&wild.guards()[0].hp>0,"cooperative guards");
    const auto guardStart=wild.guards()[0].pos;const auto bossStart=wild.boss().pos;
    for(int i=0;i<220;++i)wild.step({});
    check(!equal(guardStart,wild.guards()[0].pos),"guard patrols without player");
    check(!equal(bossStart,wild.boss().pos),"boss patrols without player");
    check(wild.walkable(wild.boss().pos)&&wild.walkable(wild.guards()[0].pos),"patrol collision");
    check(wild.reward(0)==0&&wild.reward(1)==0,"no early wilderness rewards");
    // Actual native kills, independent guard timers, continued peer movement.
    Layout small;small.width=24;small.height=24;small.floor.fill(true);small.spawn={2,2};small.guardian={21,21};small.objectives={{{3,2},{16,16},{19,19}}};
    Dungeon live(small,2,true,false,true,true);
    for(unsigned i=0;i<30&&!live.guardKills(0,0);++i)live.step({Input{0,0,true},Input{}});
    check(live.guardKills(0,0)==1&&live.guardKills(1,0)==0,"guard contribution isolation");
    check(live.guards()[0].hp==0&&live.guardRest(0)==600,"individual respawn scheduled");
    check(live.guards()[1].hp==96&&live.guards()[2].hp==120,"other guards not reset");
    for(int i=0;i<100;++i)live.step({Input{-1,0},Input{0,1}});
    const auto peer=live.hero(1).pos;const auto beforeTick=live.ticks();
    for(int i=0;i<500;++i)live.step({});
    check(live.guards()[0].hp>0&&live.guardRest(0)==0,"guard independently revived");
    check(equal(peer,live.hero(1).pos)&&live.ticks()==beforeTick+500,"peer and clock preserved");
    check(live.guardKills(0,0)==1&&live.attackBonus(0)==0,"no repeat reward from respawn");
    for(int i=0;i<100;++i)live.step({Input{1,0},Input{}});
    for(int i=0;i<2000&&live.hero(0).hp;++i)live.step({});
    check(!live.hero(0).hp,"native hero defeated");
    const auto peerBefore=live.hero(1).pos;
    for(int i=0;i<201;++i)live.step({});
    check(live.hero(0).hp==100&&equal(live.hero(0).pos,centre(small.spawn)),"hero independently recovered");
    check(equal(peerBefore,live.hero(1).pos),"hero recovery does not reset peer");
    std::cout<<n<<" checks passed\n";}
