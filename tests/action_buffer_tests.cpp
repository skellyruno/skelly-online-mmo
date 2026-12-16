#include "ActionBuffer.h"
#include <iostream>
#include <stdexcept>
using namespace skelly::input;
int main(){int n=0;auto check=[&](bool b){++n;if(!b)throw std::runtime_error("input buffer regression");};Buffer q;
check(q.empty());check(!q.push(static_cast<Action>(99)));check(!q.push(Action::note,-1));check(!q.push(Action::note,12));check(q.push(Action::north));check(q.push(Action::east));check(q.size()==1);check(q.front().action==Action::east);q.pop();
for(int note:{0,4,7}){check(q.push(Action::note,note));}check(q.push(Action::dodge));check(q.push(Action::dodge));check(q.size()==4);check(q.front().action==Action::dodge);q.pop();for(int note:{0,4,7}){check(q.front().action==Action::note&&q.front().note==note);q.pop();}check(q.empty());
for(int i=0;i<8;++i){check(q.push(Action::note,i));}check(!q.push(Action::pulse));check(q.push(Action::dodge));check(q.size()==8&&q.front().action==Action::dodge);q.pop();check(q.front().note==0);check(q.push(Action::respawn));check(q.size()==1&&q.front().action==Action::respawn);check(!q.push(Action::dodge));q.clear();q.pop();check(q.empty());std::cout<<n<<" input buffer assertions passed\n";}
