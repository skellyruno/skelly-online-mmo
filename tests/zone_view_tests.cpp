#include "ZoneView.h"
#include <iostream>
#include <stdexcept>
#include <string>
using namespace skelly::online;
int main(){int checks=0;auto check=[&](bool b){++checks;if(!b)throw std::runtime_error("zone view check failed: "+std::to_string(checks));};
Snapshot s;s.self=0;s.tick=0;s.chapter=0;s.enemy={10,5};s.enemyHp=100;s.markers={Point{3,1},Point{5,3},Point{7,5}};for(int y=1;y<=7;++y)for(int x=1;x<=11;++x)s.tiles[y][x]=true;for(auto& a:s.actors){a.pos={1,1};a.hp=a.mana=100;}
check(s.valid());Session c;check(c.needsSync());check(!c.beginAction());check(c.beginPoll());check(!c.beginPoll());check(c.receive(s));check(c.ready());check(!c.needsSync());check(c.beginAction()==1);check(!c.beginAction());c.failed();check(c.needsSync());check(!c.beginAction());check(c.beginPoll());s.tick=1;s.actors[0].sequence=1;check(c.receive(s));check(c.beginAction()==2);s.tick=2;s.actors[0].sequence=2;check(c.receive(s));
auto bad=s;bad.self=1;check(!c.receive(bad));check(c.state().self==0);bad=s;bad.tick=0;check(!c.receive(bad));bad=s;bad.actors[0].sequence=0;check(!c.receive(bad));bad=s;bad.actors[0].hp=101;check(!c.receive(bad));bad=s;bad.enemy={-1,0};check(!c.receive(bad));bad=s;bad.target=2;check(!c.receive(bad));bad=s;bad.chapter=3;check(!c.receive(bad));bad=s;bad.complete=true;check(!c.receive(bad));bad=s;bad.markers[0]={0,0};check(!c.receive(bad));bad=s;bad.actors[1].pos={100,100};check(!c.receive(bad));bad=s;bad.result=8;check(!c.receive(bad));check(c.receive(s));check(c.beginAction()==3);s.actors[0].sequence=2147483647;check(c.receive(s));check(!c.beginAction());s.chapter=2;s.complete=true;s.actors[0].stage=s.actors[1].stage=4;check(c.receive(s));check(!c.beginAction());std::cout<<checks<<" zone view assertions passed\n";}
