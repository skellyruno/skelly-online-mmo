#include "ZoneView.h"
#include <iostream>
using namespace skelly::online;
// Test-only adapter for snapshots retrieved by the HTTP integration test.
int main(){Session client;int op;while(std::cin>>op){
    if(op==1){std::cout<<client.beginAction()<<std::endl;continue;}
    if(op==2){client.failed();std::cout<<client.needsSync()<<std::endl;continue;}
    if(op==3){std::cout<<client.beginPoll()<<std::endl;continue;}
    if(op!=0)return 2;
    Snapshot s;int complete=0;std::cin>>s.self>>s.tick>>s.chapter>>s.result>>complete>>s.enemy.x>>s.enemy.y>>s.enemyHp>>s.target>>s.strike.x>>s.strike.y;s.complete=complete!=0;
    for(auto& p:s.actors){int seal=0,ready=0;std::cin>>p.pos.x>>p.pos.y>>p.hp>>p.mana>>p.xp>>p.relics>>p.stage>>p.shards>>p.sequence>>p.downs>>seal>>ready;p.seal=seal!=0;p.ready=ready!=0;}
    for(auto& row:s.tiles)for(auto& tile:row){int v=0;std::cin>>v;tile=v!=0;}
    for(auto& p:s.markers)std::cin>>p.x>>p.y;
    if(!std::cin)return 3;
    std::cout<<client.receive(s)<<std::endl;
}}
