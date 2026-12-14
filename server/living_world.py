"""Deterministic persistent Hollowwood lifecycle, derived only from native states.
No browser-supplied XP, discoveries or loot. Replay yields identical profiles.
"""
WORLD_LIMIT=1728000  # bounded 24 hours of active simulation at 20 Hz
ROUND_LIMIT=72000
VICTORY_REST=600
DEFEAT_REST=200
LANDMARKS=(('Lantern Crossroads',10,16),('Ashen Crossing',22,16),
           ('Hollow Gate',34,16),('North Shrine',10,6),
           ('Sunken Shrine',22,26),('Silent Shrine',34,6))
LOOT=((1,'Hollowwood Seal','uncommon'),(3,'Ashen Mantle','rare'),(6,'Guardian Crest','epic'))

class LivingWorld:
    def __init__(self):
        self.tick=0
        self.round=1
        self.rest=0
        self.last_result=None
        self.discovered=[set(),set()]
        self.clears=[0,0]
        self.xp=[0,0]

    @staticmethod
    def terminal(s):
        return bool(s[1] or s[2] or s[0]>=ROUND_LIMIT)

    def observe(self,s):
        """Called once after an actual nonterminal native simulation step."""
        for i in range(2):
            k=6+10*i
            if s[k+2]<=0:continue
            for index,(_,x,y) in enumerate(LANDMARKS):
                if index not in self.discovered[i] and (s[k]-x*200)**2+(s[k+1]-y*200)**2<=130**2:
                    self.discovered[i].add(index)
                    self.xp[i]+=25
        if self.terminal(s):
            self.last_result='victory' if s[1] else 'defeat' if s[2] else 'expired'
            self.rest=VICTORY_REST if s[1] else DEFEAT_REST
            if s[1]:
                for i in range(2):
                    if s[14+10*i]==1 and s[15+10*i]==1:
                        self.clears[i]+=1
                        self.xp[i]+=150

    def step_rest(self):
        if self.rest<=0:raise ValueError('No recovery interval')
        self.rest-=1
        if self.rest:return False
        self.round+=1
        return True

    def view(self,i):
        clears=self.clears[i];xp=self.xp[i]
        # Prototype cultivation gates: XP alone cannot cross a realm boundary.
        allowed=27 if clears>=6 else 18 if clears>=3 else 9 if clears>=1 else 3
        level=min(allowed,1+xp//50)
        return {'tick':self.tick,'round':self.round,'restTicks':self.rest,
                'lastResult':self.last_result,'xp':xp,'clears':clears,
                'level':level,'realm':(level-1)//9+1,'trialRequired':level==allowed and allowed<27,
                'discoveries':[{'name':name,'x':x,'y':y} for j,(name,x,y) in enumerate(LANDMARKS) if j in self.discovered[i]],
                'loot':[{'name':name,'rarity':rarity} for count,name,rarity in LOOT if clears>=count]}
