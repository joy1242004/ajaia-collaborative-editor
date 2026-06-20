
-- Enum for collaborator role
CREATE TYPE public.collaborator_role AS ENUM ('viewer', 'editor');

-- Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can view all profiles"
  ON public.profiles FOR SELECT TO authenticated USING (true);

-- Documents
CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'Untitled document',
  content jsonb NOT NULL DEFAULT '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO authenticated;
GRANT ALL ON public.documents TO service_role;

-- Collaborators
CREATE TABLE public.document_collaborators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.collaborator_role NOT NULL DEFAULT 'viewer',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_collaborators TO authenticated;
GRANT ALL ON public.document_collaborators TO service_role;

-- Security definer helpers (avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.is_document_owner(_doc uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.documents WHERE id = _doc AND owner_id = _uid);
$$;

CREATE OR REPLACE FUNCTION public.is_document_collaborator(_doc uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.document_collaborators WHERE document_id = _doc AND user_id = _uid);
$$;

CREATE OR REPLACE FUNCTION public.is_document_editor(_doc uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.document_collaborators WHERE document_id = _doc AND user_id = _uid AND role = 'editor');
$$;

-- Documents policies
CREATE POLICY "View own or shared documents"
  ON public.documents FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.is_document_collaborator(id, auth.uid()));
CREATE POLICY "Owners insert documents"
  ON public.documents FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners and editors update documents"
  ON public.documents FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.is_document_editor(id, auth.uid()))
  WITH CHECK (owner_id = auth.uid() OR public.is_document_editor(id, auth.uid()));
CREATE POLICY "Owners delete documents"
  ON public.documents FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

-- Collaborators policies
CREATE POLICY "View collaborators of accessible documents"
  ON public.document_collaborators FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_document_owner(document_id, auth.uid()));
CREATE POLICY "Owners add collaborators"
  ON public.document_collaborators FOR INSERT TO authenticated
  WITH CHECK (public.is_document_owner(document_id, auth.uid()));
CREATE POLICY "Owners update collaborators"
  ON public.document_collaborators FOR UPDATE TO authenticated
  USING (public.is_document_owner(document_id, auth.uid()))
  WITH CHECK (public.is_document_owner(document_id, auth.uid()));
CREATE POLICY "Owners remove collaborators"
  ON public.document_collaborators FOR DELETE TO authenticated
  USING (public.is_document_owner(document_id, auth.uid()));

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER update_documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
