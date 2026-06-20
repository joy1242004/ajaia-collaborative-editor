
REVOKE EXECUTE ON FUNCTION public.is_document_owner(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_document_collaborator(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_document_editor(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_document_owner(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_document_collaborator(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_document_editor(uuid, uuid) TO authenticated;
