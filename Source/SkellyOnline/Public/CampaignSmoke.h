#pragma once
#include "CampaignSave.h"
namespace skelly::slice {
// Shared native/portable end-to-end campaign driver. Every loop is bounded.
struct CampaignSmokeResult { bool success=false; unsigned actions=0,chapters=0; int xp=0,relics=0; };
inline CampaignSmokeResult run_campaign_smoke(CampaignSave& session){
    CampaignSmokeResult out;
    auto act=[&](Action a,int n=0){++out.actions;return session.act(a,n);};
    auto& c=session.campaign();
    const Point directions[]={{0,-1},{0,1},{-1,0},{1,0}};
    auto route=[&](Point goal){
        const auto& w=c.world();const auto start=w.player(0).pos;
        Point queue[117]{};Action first[13][9]{};bool seen[13][9]{};int head=0,tail=0;queue[tail++]=start;seen[start.x][start.y]=true;
        while(head<tail){auto p=queue[head++];if(distance(p,goal)==0)return first[p.x][p.y];for(unsigned i=0;i<4;++i){Point next{p.x+directions[i].x,p.y+directions[i].y};if(w.walkable(next)&&!seen[next.x][next.y]){seen[next.x][next.y]=true;first[next.x][next.y]=distance(p,start)==0?static_cast<Action>(i+1):first[p.x][p.y];queue[tail++]=next;}}}
        return Action::wait;
    };
    auto go=[&](Point goal){for(int i=0;i<117&&distance(c.world().player(0).pos,goal);++i){auto a=route(goal);if(a==Action::wait||act(a)!=Result::accepted)return false;}return distance(c.world().player(0).pos,goal)==0;};
    for(unsigned chapter=0;chapter<3;++chapter){
        if(c.chapter()!=chapter||act(Action::interact)!=Result::accepted)return out;
        for(unsigned i=0;i<3;++i){
            if(!go(c.world().marker(i)))return out;
            if(chapter&&i==2){if(act(Action::interact)!=Result::locked)return out;for(int n:{0,chapter==1?3:4,7})act(Action::note,n);if(c.world().player(0).seal)return out;for(int n:{0,chapter==1?4:3,7})if(act(Action::note,n)!=Result::accepted)return out;}
            if(act(Action::interact)!=Result::accepted)return out;
        }
        for(unsigned i=0;i<180&&c.world().enemy_hp()>0;++i){const auto& w=c.world();const auto& p=w.player(0);if(!p.hp){act(Action::respawn);continue;}if(w.target()>=0){act(Action::dodge);continue;}if(distance(p.pos,w.enemy())>2){act(route(w.enemy()));continue;}if(act(Action::pulse)==Result::out_of_range)act(route(w.enemy()));}
        if(c.world().enemy_hp()!=0||c.world().player(0).stage!=3||!go(keeper)||act(Action::interact)!=Result::accepted)return out;
        if(c.xp()!=int((chapter+1)*150)||c.relics()!=int(chapter+1)||act(Action::interact)!=Result::accepted)return out;
        ++out.chapters;
    }
    out.xp=c.xp();out.relics=c.relics();out.success=c.finished()&&out.xp==450&&out.relics==3;return out;
}
}
