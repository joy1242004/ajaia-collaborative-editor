
ALTER TABLE public.documents
  ADD CONSTRAINT documents_owner_id_profiles_fkey
  FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.document_collaborators
  ADD CONSTRAINT document_collaborators_user_id_profiles_fkey
  FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
