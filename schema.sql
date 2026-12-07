-- ==========================================================================
-- DAILY WORK TRACKER - DATABASE SCHEMA SETUP SCRIPT
-- Copy and run this script in the SQL Editor of your Supabase Project dashboard.
-- ==========================================================================

-- 1. Create the 'tasks' table
CREATE TABLE IF NOT EXISTS public.tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('SMS', 'Email', 'Push', 'Discover Card')),
    time_taken INTEGER NOT NULL CHECK (time_taken > 0), -- Stored in minutes
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    status TEXT NOT NULL CHECK (status IN ('Done', 'Pending')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Enable Row Level Security (RLS) to secure the data
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

-- 3. Create RLS Security Policies so users only see/edit their own data

-- Policy A: Allow users to view only their own tasks
CREATE POLICY "Enable read access for authenticated users" 
    ON public.tasks 
    FOR SELECT 
    TO authenticated 
    USING (auth.uid() = user_id);

-- Policy B: Allow users to insert tasks for themselves
CREATE POLICY "Enable insert access for authenticated users" 
    ON public.tasks 
    FOR INSERT 
    TO authenticated 
    WITH CHECK (auth.uid() = user_id);

-- Policy C: Allow users to update their own tasks
CREATE POLICY "Enable update access for authenticated users" 
    ON public.tasks 
    FOR UPDATE 
    TO authenticated 
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Policy D: Allow users to delete their own tasks
CREATE POLICY "Enable delete access for authenticated users" 
    ON public.tasks 
    FOR DELETE 
    TO authenticated 
    USING (auth.uid() = user_id);

-- ==========================================================================
-- MIGRATION for EXISTING databases (safe: does NOT delete or change any data)
-- Run this once in the Supabase SQL Editor to allow the 'Discover Card' type.
-- ==========================================================================
ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS tasks_type_check;
ALTER TABLE public.tasks ADD CONSTRAINT tasks_type_check
    CHECK (type IN ('SMS', 'Email', 'Push', 'Discover Card'));
