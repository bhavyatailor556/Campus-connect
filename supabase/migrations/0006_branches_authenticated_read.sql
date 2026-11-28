-- Allow authenticated users to read the branch list.
-- RLS remains enabled and the existing branches_read_public
-- policy continues to control row visibility.

grant select on public.branches to authenticated;
