import { User } from "../users/user.entity.js";
import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryColumn,
    type Relation
} from "typeorm";

@Entity("photos")
export class Photo {

    @PrimaryColumn({ type: "varchar", length: 36 })
    id!: string;

    @Index()
    @Column({ type: "varchar", length: 36 })
    userId!: string;

    @Column({ length: 255 })
    name!: string;

    @Column({ length: 512 })
    key!: string;

    @Column({ length: 100 })
    type!: string;

    @Column({ type: "int" })
    size!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @ManyToOne(() => User, (user) => user.photos, { onDelete: "CASCADE" })
    @JoinColumn({ name: "userId" })
    user!: Relation<User>;

};