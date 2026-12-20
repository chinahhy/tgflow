"use client";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";

import { type TelegramAccount } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Circle, PhoneCall } from "lucide-react";
import { Spoiler } from "spoiled";
import AccountDeleteDialog from "@/components/account-delete-dialog";
import { AccountDialog } from "@/components/account-dialog";
import { Button } from "@/components/ui/button";

interface AccountListProps {
  accounts: TelegramAccount[];
  onSelectAccount: (accountId: string) => void;
}

export function AccountList({ accounts, onSelectAccount }: AccountListProps) {
  useLocale();
  return (
    <div className="grid max-w-4xl grid-cols-1 gap-3">
      {accounts.map((account) => (
        <Card key={account.id} className="group relative shadow-none">
          <AccountDeleteDialog
            telegramId={account.id}
            className="absolute right-2 top-3 text-muted-foreground"
          />
          <CardContent className="p-4 pr-14">
            <div className="flex items-start gap-4">
              <Avatar className="h-12 w-12">
                <AvatarImage
                  src={
                    account.avatar
                      ? `data:image/jpeg;base64,${account.avatar}`
                      : undefined
                  }
                />
                <AvatarFallback>{account.name[0]}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="min-w-0 truncate font-semibold">
                    {account.status === "active" ? (
                      <button
                        className="block max-w-full truncate text-primary"
                        onClick={() => onSelectAccount(account.id)}
                      >
                        {account.name}
                      </button>
                    ) : (
                      account.name
                    )}
                  </h3>
                  <Badge
                    variant={
                      account.status === "active" && !account.sleeping
                        ? "default"
                        : "secondary"
                    }
                  >
                    <Circle
                      className={`mr-1 h-2 w-2 ${
                        account.sleeping
                          ? "text-amber-500"
                          : account.status === "active"
                            ? "text-green-500"
                            : "text-gray-500"
                      }`}
                    />
                    {t(account.sleeping ? "sleeping" : account.status)}
                  </Badge>
                </div>
                {account.status === "active" && !account.sleeping && (
                  <div className="flex items-center text-sm text-muted-foreground">
                    <PhoneCall className="mr-1 h-3 w-3" />
                    <Spoiler>{account.phoneNumber}</Spoiler>
                  </div>
                )}
                {account.status === "inactive" && (
                  <AccountDialog>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onSelectAccount(account.id)}
                    >
                      {t("Activate")}
                    </Button>
                  </AccountDialog>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
