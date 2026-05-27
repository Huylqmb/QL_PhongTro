'use client';

import { useState } from 'react';
import { signIn, getSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Eye, EyeOff, Loader2, Mail, Phone } from 'lucide-react';

const emailSchema = z.string().email();
const phoneRegex = /^(?:\+84|84|0)\d{9,10}$/;
const managementRoles = new Set(['admin', 'chuNha', 'nhanVien']);

const loginSchema = z.object({
  taiKhoan: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập email hoặc số điện thoại')
    .refine(
      (value) => emailSchema.safeParse(value).success || phoneRegex.test(value.replace(/[\s.-]/g, '')),
      'Vui lòng nhập email hoặc số điện thoại hợp lệ'
    ),
  matKhau: z.string().min(6, 'Mật khẩu phải có ít nhất 6 ký tự'),
});

type LoginForm = z.infer<typeof loginSchema>;

const normalizePhoneNumber = (value: string) => {
  const digits = value.replace(/\D/g, '');

  if (digits.startsWith('84')) {
    return `0${digits.slice(2)}`;
  }

  return digits;
};

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      taiKhoan: '',
      matKhau: '',
    },
  });

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    setError('');

    const taiKhoan = data.taiKhoan.trim();
    const isEmail = emailSchema.safeParse(taiKhoan).success;

    try {
      if (isEmail) {
        const result = await signIn('credentials', {
          email: taiKhoan.toLowerCase(),
          matKhau: data.matKhau,
          redirect: false,
        });

        if (result?.error) {
          setError('Email hoặc mật khẩu không đúng');
          return;
        }

        const session = await getSession();
        const role = session?.user?.role;

        if (role && managementRoles.has(role)) {
          router.replace('/dashboard');
          return;
        }

        setError('Tài khoản này không thể đăng nhập vào khu vực quản lý');
        return;
      }

      const response = await fetch('/api/auth/khach-thue/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          soDienThoai: normalizePhoneNumber(taiKhoan),
          matKhau: data.matKhau,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        setError('Số điện thoại hoặc mật khẩu không đúng');
        return;
      }

      localStorage.setItem('khachThueToken', result.data.token);
      localStorage.setItem('khachThueData', JSON.stringify(result.data.khachThue));
      router.replace('/khach-thue/dashboard');
    } catch (submitError) {
      console.error('Login error:', submitError);
      setError('Đã xảy ra lỗi, vui lòng thử lại');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 px-4 py-6 md:px-6 md:py-12">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-md items-center justify-center">
        <div className="w-full space-y-6 md:space-y-8">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 md:text-3xl">Đăng nhập hệ thống</h1>
            <p className="mt-2 text-sm text-gray-600">Dành cho quản lý và khách thuê</p>
          </div>

          <Card className="border-gray-200/80 shadow-lg shadow-slate-200/40">
            <CardHeader className="space-y-2 p-4 md:p-6">
              <CardTitle className="text-lg md:text-xl">Đăng nhập</CardTitle>
              <CardDescription className="text-sm text-gray-600">
                Nhập email hoặc số điện thoại để hệ thống tự nhận diện đúng tài khoản.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 md:p-6 md:pt-0">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label htmlFor="taiKhoan">Tài khoản</Label>
                  <div className="relative">
                    <Input
                      id="taiKhoan"
                      type="text"
                      placeholder="Nhập email hoặc số điện thoại"
                      {...register('taiKhoan')}
                      className={`pr-20 text-sm ${errors.taiKhoan ? 'border-red-500' : ''}`}
                    />
                    <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center gap-2 text-gray-400">
                      <Mail className="h-4 w-4" />
                      <Phone className="h-4 w-4" />
                    </div>
                  </div>
                  {errors.taiKhoan && <p className="text-sm text-red-500">{errors.taiKhoan.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="matKhau">Mật khẩu</Label>
                  <div className="relative">
                    <Input
                      id="matKhau"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Nhập mật khẩu"
                      {...register('matKhau')}
                      className={`pr-10 text-sm ${errors.matKhau ? 'border-red-500' : ''}`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                  {errors.matKhau && <p className="text-sm text-red-500">{errors.matKhau.message}</p>}
                </div>

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Đang đăng nhập...
                    </>
                  ) : (
                    'Đăng nhập'
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
