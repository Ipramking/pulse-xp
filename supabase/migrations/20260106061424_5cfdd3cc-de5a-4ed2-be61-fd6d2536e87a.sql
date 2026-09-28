-- Add audio coaching preference to profiles
ALTER TABLE public.profiles ADD COLUMN audio_coaching_enabled BOOLEAN DEFAULT true;

-- Create friends table
CREATE TABLE public.friends (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  friend_id UUID NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, friend_id)
);

-- Enable RLS on friends
ALTER TABLE public.friends ENABLE ROW LEVEL SECURITY;

-- Friends RLS policies
CREATE POLICY "Users can view their own friend requests" 
ON public.friends FOR SELECT 
USING (auth.uid() = user_id OR auth.uid() = friend_id);

CREATE POLICY "Users can send friend requests" 
ON public.friends FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update friend requests they received or sent" 
ON public.friends FOR UPDATE 
USING (auth.uid() = user_id OR auth.uid() = friend_id);

CREATE POLICY "Users can delete their own friend connections" 
ON public.friends FOR DELETE 
USING (auth.uid() = user_id OR auth.uid() = friend_id);

-- Create shared_workouts table
CREATE TABLE public.shared_workouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  workout_history_id UUID REFERENCES public.workout_history(id),
  share_code TEXT UNIQUE NOT NULL,
  message TEXT,
  workout_title TEXT,
  exercises_completed INTEGER,
  duration_seconds INTEGER,
  xp_earned INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ DEFAULT (now() + INTERVAL '30 days')
);

-- Enable RLS on shared_workouts
ALTER TABLE public.shared_workouts ENABLE ROW LEVEL SECURITY;

-- Shared workouts RLS policies
CREATE POLICY "Anyone can view shared workouts by share_code" 
ON public.shared_workouts FOR SELECT 
USING (true);

CREATE POLICY "Users can create their own shared workouts" 
ON public.shared_workouts FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own shared workouts" 
ON public.shared_workouts FOR DELETE 
USING (auth.uid() = user_id);

-- Create challenges table
CREATE TABLE public.challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  challenge_type TEXT NOT NULL CHECK (challenge_type IN ('streak', 'workouts', 'xp', 'duration')),
  target_value INTEGER NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS on challenges
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;

-- Create challenge_participants table
CREATE TABLE public.challenge_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  current_progress INTEGER DEFAULT 0,
  joined_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(challenge_id, user_id)
);

-- Enable RLS on challenge_participants
ALTER TABLE public.challenge_participants ENABLE ROW LEVEL SECURITY;

-- Challenges RLS - users can see challenges they created or participate in
CREATE POLICY "Users can view challenges they participate in or created" 
ON public.challenges FOR SELECT 
USING (
  auth.uid() = creator_id OR
  EXISTS (
    SELECT 1 FROM public.challenge_participants 
    WHERE challenge_id = challenges.id AND user_id = auth.uid()
  )
);

CREATE POLICY "Users can create challenges" 
ON public.challenges FOR INSERT 
WITH CHECK (auth.uid() = creator_id);

CREATE POLICY "Creators can update their challenges" 
ON public.challenges FOR UPDATE 
USING (auth.uid() = creator_id);

CREATE POLICY "Creators can delete their challenges" 
ON public.challenges FOR DELETE 
USING (auth.uid() = creator_id);

-- Challenge participants RLS
CREATE POLICY "Users can view participants of their challenges" 
ON public.challenge_participants FOR SELECT 
USING (
  auth.uid() = user_id OR
  EXISTS (
    SELECT 1 FROM public.challenges 
    WHERE id = challenge_participants.challenge_id AND creator_id = auth.uid()
  )
);

CREATE POLICY "Users can join challenges" 
ON public.challenge_participants FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own progress" 
ON public.challenge_participants FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can leave challenges" 
ON public.challenge_participants FOR DELETE 
USING (auth.uid() = user_id);

-- Add indexes for performance
CREATE INDEX idx_friends_user_id ON public.friends(user_id);
CREATE INDEX idx_friends_friend_id ON public.friends(friend_id);
CREATE INDEX idx_shared_workouts_share_code ON public.shared_workouts(share_code);
CREATE INDEX idx_challenges_creator ON public.challenges(creator_id);
CREATE INDEX idx_challenge_participants_user ON public.challenge_participants(user_id);
CREATE INDEX idx_challenge_participants_challenge ON public.challenge_participants(challenge_id);