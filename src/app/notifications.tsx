import { NotificationListScreen } from '@/components/notifications/NotificationListScreen';
import { useMotherNotifications } from '@/features/notifications/useNotifications';

export default function NotificationsScreen() {
  const {
    items,
    unreadCount,
    isLoading,
    isRefetching,
    refetch,
    markRead,
    markAllRead,
    deleteItem,
    clearAll,
  } = useMotherNotifications();

  return (
    <NotificationListScreen
      items={items}
      unreadCount={unreadCount}
      isLoading={isLoading}
      isRefetching={isRefetching}
      onRefresh={() => {
        void refetch();
      }}
      onMarkRead={markRead}
      onMarkAllRead={markAllRead}
      onDelete={deleteItem}
      onClearAll={clearAll}
      emptyDescription="Appointment updates, payment reminders, and doctor messages will appear here."
    />
  );
}
