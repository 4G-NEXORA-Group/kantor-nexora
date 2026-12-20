-- 4G NEXORA Group
-- Align the Team Chat message limit with the orchestrator's 12,000-character
-- response storage ceiling so long internal agent drafts can be saved.

alter table public.chat_messages
  drop constraint if exists chat_messages_content_check;

alter table public.chat_messages
  add constraint chat_messages_content_check
  check (
    length(trim(both from content)) >= 1
    and length(trim(both from content)) <= 12000
  );
