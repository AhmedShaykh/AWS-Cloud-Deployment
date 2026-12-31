import { Photo } from "../photos/photo.entity.js";
import {
    Column,
    CreateDateColumn,
    Entity,
    OneToMany,
    PrimaryGeneratedColumn,
    type Relation
} from "typeorm";

@Entity("users")
export class User {

    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column({ length: 100 })
    name!: string;

    @Column({ length: 255, unique: true })
    email!: string;

    @Column({ length: 255, select: false })
    password!: string;

    @CreateDateColumn()
    createdAt!: Date;

    @OneToMany(() => Photo, (photo) => photo.user)
    photos!: Relation<Photo[]>;

};