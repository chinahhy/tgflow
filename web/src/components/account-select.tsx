"use client";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Ellipsis } from "lucide-react";
import { type useTelegramAccount } from "@/hooks/use-telegram-account";

type AccountSelectProps = ReturnType<typeof useTelegramAccount> & {
  disabled?: boolean;
  ariaLabel?: string;
  includeInactive?: boolean;
};

export default function AccountSelect({
  isLoading,
  getAccounts,
  accountId,
  account,
  handleAccountChange,
  disabled,
  ariaLabel,
  includeInactive = false,
}: AccountSelectProps) {
  useLocale();
  const accounts = getAccounts(includeInactive ? undefined : "active");

  return (
    <Select
      disabled={disabled}
      value={accountId ?? ""}
      onValueChange={handleAccountChange}
    >
      <SelectTrigger aria-label={ariaLabel} className="w-full md:w-[200px]">
        <SelectValue placeholder={t("Select account ...")}>
          {account ? (
            <div className="flex items-center gap-2">
              <Avatar className="h-6 w-6">
                <AvatarImage
                  src={
                    account.avatar
                      ? `data:image/png;base64,${account.avatar}`
                      : undefined
                  }
                />
                <AvatarFallback>{account.name[0]}</AvatarFallback>
              </Avatar>
              <span className="max-w-[170px] overflow-hidden truncate">
                {account.name}
              </span>
            </div>
          ) : (
            t("Select account ...")
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {isLoading && (
          <SelectItem value="loading" disabled className="flex justify-center">
            <Ellipsis className="h-4 w-4 animate-pulse" />
          </SelectItem>
        )}
        <SelectGroup>
          {accounts.map((account) => (
            <SelectItem key={account.id} value={account.id}>
              <div className="flex items-center gap-2">
                <Avatar className="h-6 w-6">
                  <AvatarImage
                    src={
                      account.avatar
                        ? `data:image/png;base64,${account.avatar}`
                        : undefined
                    }
                  />
                  <AvatarFallback>{account.name[0]}</AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-col">
                  <span className="max-w-48 truncate font-medium">
                    {account.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {account.phoneNumber
                      ? "••• " + account.phoneNumber.slice(-4)
                      : ""}
                  </span>
                </div>
              </div>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
