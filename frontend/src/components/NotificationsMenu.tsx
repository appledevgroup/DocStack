import { useState } from "react";
import { BellIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { notifications } from "../data/dashboard";
import { useWorkspace } from "../data/WorkspaceContext";

/** Bell button in the header, with a popover listing recent notifications. */
export default function NotificationsMenu() {
  const [all, setItems] = useState(notifications);
  const { current } = useWorkspace();
  const items = current.id === "w1" ? all : [];
  const unread = items.filter((item) => !item.read).length;

  return (
    <Popover>
      <PopoverTrigger
        render={<Button variant="ghost" size="icon" className="relative" />}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      >
        <BellIcon />
        {unread > 0 && (
          <Badge className="absolute -top-2 -right-2 px-1.5">{unread}</Badge>
        )}
      </PopoverTrigger>

      <PopoverContent align="end">
        <PopoverHeader className="flex-row items-center justify-between">
          <PopoverTitle>Notifications</PopoverTitle>
          <Button
            variant="link"
            size="sm"
            disabled={unread === 0}
            onClick={() => setItems((list) => list.map((item) => ({ ...item, read: true })))}
          >
            Mark all read
          </Button>
        </PopoverHeader>
        <Separator />
        <ItemGroup>
          {items.map((item) => (
            <Item key={item.id} role="listitem" size="xs" variant={item.read ? "default" : "muted"}>
              <ItemContent className="min-w-0">
                <ItemTitle>{item.title}</ItemTitle>
                <ItemDescription>{item.time}</ItemDescription>
              </ItemContent>
              {!item.read && (
                <ItemActions>
                  <Badge>New</Badge>
                </ItemActions>
              )}
            </Item>
          ))}
        </ItemGroup>
      </PopoverContent>
    </Popover>
  );
}
