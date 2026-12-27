import * as React from "react";
import { useFormContext, type FieldValues } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, type FormFieldProps } from "../FormField";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export interface AppInputProps<T extends FieldValues>
    extends Omit<React.ComponentProps<"input">, "name" | "type">,
    Omit<FormFieldProps<T>, "children"> {
    type?: React.ComponentProps<"input">["type"] | "textarea";
}

/** Passes its props to the input itself, so that FormField can link the label and errors to it. */
function PasswordInput(props: Omit<React.ComponentProps<"input">, "type">) {
    const [showPassword, setShowPassword] = useState(false);

    return (
        <div className="relative">
            <Input type={showPassword ? "text" : "password"} {...props} />
            <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute top-0 right-0 h-full px-3 hover:bg-transparent cursor-pointer"
            >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
        </div>
    );
}

/**
 * Standard native text input RHF wrapper.
 * Uses `register` internally since native inputs shouldn't incur the React re-render 
 * overhead of controlled components (`useController`). 
 */
export function AppInput<T extends FieldValues>({
    name,
    label,
    description,
    required,
    className,
    type,
    ...inputProps
}: AppInputProps<T>) {
    const { register } = useFormContext<T>();

    return (
        <FormField
            name={name}
            label={label}
            description={description}
            required={required}
            className={className}
        >
            {type === "textarea" ? (
                <Textarea {...register(name)} {...(inputProps as React.ComponentProps<"textarea">)} />
            ) :
                type === "password" ? (
                    <PasswordInput {...register(name)} {...inputProps} />
                ) : (
                    <Input type={type} {...register(name)} {...inputProps} />
                )}
        </FormField>
    );
}
